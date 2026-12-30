import type { INestApplication } from '@nestjs/common';
import type { AiModel, ModelResponse } from '@rawasi/ai';
import { businessToday } from '@rawasi/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import { AiCalls } from '../../src/modules/ai/ai-calls';
import { MODEL_FROM, type ModelSettings } from '../../src/modules/ai/ai-model';
import type { AiSettingsDto } from '../../src/modules/ai/dto/ai-settings.dto';
import type { AiUsageDto } from '../../src/modules/ai/dto/ai-usage.dto';
import { bearer, createTestApp, resetDatabase, signIn, type ErrorBody } from './harness';

const URL = '/api/v1/ai';
const claude = { provider: 'anthropic', model: 'claude-opus-5-6', apiKey: 'test-key-0001' };

/** The app's AI model: set in the admin, tried, counted and held against its limits. */
describe('ai', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  /** What the model was made of, the last time; it answers with a million tokens read: 15 riyals. */
  let reached: ModelSettings | undefined;
  const answer: ModelResponse = {
    content: [{ type: 'text', text: 'ok' }],
    stopReason: 'end',
    usage: { inputTokens: 1_000_000, outputTokens: 0 },
  };
  const model: AiModel = {
    complete: async () => {
      await new Promise((r) => setTimeout(r, 30));
      return answer;
    },
  };
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const save = (body: object) => http().put(`${URL}/settings`).set(bearer(admin)).send(body);
  const limit = (total: number | null, features: object[] = []) =>
    http().put(`${URL}/usage/limits`).set(bearer(admin)).send({ total, features });

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp((b) =>
      b.overrideProvider(MODEL_FROM).useValue((s: ModelSettings) => {
        reached = s;
        return s.provider === 'none' ? null : model;
      }),
    );
    admin = (await signIn(app, 'admin@example.com')).accessToken;
    viewer = (await signIn(app, 'viewer@example.com')).accessToken;
  });
  beforeEach(async () => {
    await prisma.aiSettings.deleteMany();
    await prisma.aiUsage.deleteMany();
    await prisma.aiLimit.deleteMany();
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('is the server’s until one is chosen, then the admin’s, its key sealed and never told', async () => {
    const read = () => http().get(`${URL}/settings`).set(bearer(admin)).expect(200);
    expect((await read()).body).toMatchObject({ provider: 'none', fromServer: true });
    const off = await http().post(`${URL}/settings/test`).set(bearer(admin)).expect(503);
    expect(code(off)).toBe('AI_DISABLED');

    const saved = (await save(claude).expect(200)).body as AiSettingsDto;
    expect(saved).toMatchObject({ keyHint: '0001', fromServer: false });
    const row = await prisma.aiSettings.findFirstOrThrow();
    expect(JSON.stringify([saved, row, (await read()).body])).not.toContain(claude.apiKey);
    await http().post(`${URL}/settings/test`).set(bearer(admin)).expect(204);
    expect(reached).toMatchObject({ model: claude.model, apiKey: claude.apiKey });

    // Another address asks for its own key: the one kept is never sent there.
    const { apiKey: _key, ...rest } = claude;
    const refused = await save({ ...rest, baseUrl: 'https://api.example.com' }).expect(400);
    expect((refused.body as ErrorBody).errors[0]).toMatchObject({ field: 'apiKey' });
    await save({ ...claude, provider: 'openai', baseUrl: 'http://10.0.0.1/v1' }).expect(400);
    // rawasi:feature audit
    const log = await prisma.auditLog.findMany({ where: { entityType: 'ai-settings' } });
    expect(log).toHaveLength(1);
    expect(JSON.stringify(log)).not.toContain(claude.apiKey);
    // rawasi:end audit
  });

  it('counts what each call cost, and stops at the limit', async () => {
    await save(claude).expect(200);
    await limit(1_000).expect(200);
    const test = () => http().post(`${URL}/settings/test`).set(bearer(admin));
    await test().expect(204);
    const spent = (await http().get(`${URL}/usage`).set(bearer(admin)).expect(200))
      .body as AiUsageDto;
    expect(spent).toMatchObject({ total: 1_000, cost: 1_500, estimated: 0 });
    expect(spent.features).toContainEqual(
      expect.objectContaining({ feature: 'trial', requests: 1, tokens: 1_000_000, cost: 1_500 }),
    );
    const stopped = await test().expect(429);
    expect(code(stopped)).toBe('AI_LIMIT_REACHED');
    await limit(null, [{ feature: 'trial', limit: 0 }]).expect(200);
    await test().expect(429);
    expect(await prisma.aiHold.count()).toBe(0);
  });

  it('takes a model with no price for a dear one, and says that it is a guess', async () => {
    await save({ ...claude, model: 'model-x' }).expect(200);
    await http().post(`${URL}/settings/test`).set(bearer(admin)).expect(204);
    const usage = () => http().get(`${URL}/usage`).set(bearer(admin)).expect(200);
    expect((await usage()).body).toMatchObject({ cost: 3_750, estimated: 3_750 });
    await save({ ...claude, model: 'model-x', priceInput: 100, priceOutput: 100 }).expect(200);
    await http().post(`${URL}/settings/test`).set(bearer(admin)).expect(204);
    expect((await usage()).body).toMatchObject({ cost: 4_125, estimated: 3_750 });
  });

  it('lets many calls at once go no further than the limit has room for', async () => {
    await save(claude).expect(200);
    await limit(50).expect(200);
    const calls = app.get(AiCalls);
    // Each keeps 15 halalas aside: four fill the 50, whoever asks next waits for the month after.
    const expect15 = { inputTokens: 10_000, outputTokens: 0 };
    const done = await Promise.allSettled(
      Array.from({ length: 12 }, () => calls.ask('trial', { messages: [] }, { expect: expect15 })),
    );
    expect(done.filter((d) => d.status === 'fulfilled')).toHaveLength(4);
    expect(await prisma.aiHold.count()).toBe(0);
    const [row] = await prisma.aiUsage.findMany();
    expect(row).toMatchObject({ requests: 4, day: new Date(businessToday(new Date())) });
  });

  it('is the staff’s to see, and to change with a key of its own', async () => {
    await http().get(`${URL}/settings`).expect(401);
    for (const path of ['settings', 'usage'])
      await http().get(`${URL}/${path}`).set(bearer(viewer)).expect(200);
    await http().put(`${URL}/settings`).set(bearer(viewer)).send(claude).expect(403);
    await http().post(`${URL}/settings/test`).set(bearer(viewer)).expect(403);
    await http().put(`${URL}/usage/limits`).set(bearer(viewer)).send({ total: 1 }).expect(403);
    await limit(-1).expect(400);
    await limit(1, [{ feature: 'nothing', limit: 1 }]).expect(400);
    await limit(1, [null as unknown as object]).expect(400);
  });
});
