import type { INestApplication } from '@nestjs/common';
import type { AiModel, ModelRequest, ModelResponse } from '@rawasi/ai';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import { MODEL_FROM } from '../../src/modules/ai/ai-model';
import { bearer, createTestApp, resetDatabase, signIn, type ErrorBody } from './harness';

type Reply = {
  conversationId: string;
  text: string;
  proposal: { id: string; tool: string; input: { body?: { name?: string } } } | null;
};
const URL = '/api/v1/assistant';

/**
 * The model, scripted: asked about roles, it lists them through the API, then answers; asked to
 * add one, it proposes the change. It also keeps what it was sent, to check the tools' results.
 */
class ScriptedModel implements AiModel {
  readonly requests: ModelRequest[] = [];

  complete(req: ModelRequest): Promise<ModelResponse> {
    // A copy: the loop goes on adding to the conversation it passed.
    this.requests.push(structuredClone(req));
    const last = req.messages.at(-1)!;
    const said = last.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    const usage = { inputTokens: 100, outputTokens: 20 };
    if (last.content[0]?.type === 'tool_result')
      return Promise.resolve({
        content: [{ type: 'text', text: 'لديك دوران.' }],
        stopReason: 'end',
        usage,
      });
    if (said.includes('أضف'))
      return Promise.resolve({
        content: [
          { type: 'provider', provider: 'anthropic', data: { type: 'thinking', signature: 's' } },
          {
            type: 'tool_use',
            id: 'tu-create',
            name: 'StaffRoles_create',
            input: { body: { name: 'الدعم', permissions: ['users:view'] } },
          },
        ],
        stopReason: 'tool_use',
        usage,
      });
    return Promise.resolve({
      content: [{ type: 'tool_use', id: 'tu-list', name: 'StaffRoles_list', input: {} }],
      stopReason: 'tool_use',
      usage,
    });
  }
}

/** The assistant: it reads as the person through the API's routes, and proposes changes. */
describe('assistant', () => {
  const prisma = new PrismaClient();
  const model = new ScriptedModel();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp((b) => b.overrideProvider(MODEL_FROM).useValue(() => model));
    // The tools call this API over HTTP, as the person: it listens on a port of its own.
    await app.listen(0, '127.0.0.1');
    admin = (await signIn(app, 'admin@example.com')).accessToken;
    viewer = (await signIn(app, 'viewer@example.com')).accessToken;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('reads through the API as the person, then answers', async () => {
    const reply = (
      await http()
        .post(`${URL}/conversations`)
        .set(bearer(admin))
        .send({ text: 'ما الأدوار عندنا؟' })
        .expect(201)
    ).body as Reply;
    expect(reply).toMatchObject({ text: 'لديك دوران.', proposal: null });
    // The second call carried the route's own answer: the roles the person may see.
    const results = model.requests[1]!.messages.at(-1)!.content;
    expect(results[0]).toMatchObject({ type: 'tool_result', isError: false });
    expect(JSON.stringify(results)).toContain('Administrator');
    // Only routes this person may call are offered, never the assistant's own.
    const tools = model.requests[0]!.tools!.map((t) => t.name);
    expect(tools).toContain('StaffRoles_create');
    expect(tools.some((t) => t.startsWith('Assistant'))).toBe(false);

    const conversation = (
      await http()
        .get(`${URL}/conversations/${reply.conversationId}`)
        .set(bearer(admin))
        .expect(200)
    ).body as { messages: { role: string; text: string }[] };
    expect(conversation.messages.map((m) => [m.role, m.text])).toEqual([
      ['user', 'ما الأدوار عندنا؟'],
      ['assistant', 'لديك دوران.'],
    ]);
  });

  it('proposes a change, never makes it, and makes it on the person’s Yes', async () => {
    const reply = (
      await http()
        .post(`${URL}/conversations`)
        .set(bearer(admin))
        .send({ text: 'أضف دور الدعم' })
        .expect(201)
    ).body as Reply;
    expect(reply.proposal).toMatchObject({
      id: 'tu-create',
      tool: 'StaffRoles_create',
      input: { body: { name: 'الدعم' } },
    });
    expect(await prisma.role.count({ where: { name: 'الدعم' } })).toBe(0);
    // The thinking block went back to the model unchanged, after the proposal was noted.
    const resent = model.requests.at(-1)!.messages.at(-2)!.content;
    expect(resent[0]).toEqual({
      type: 'provider',
      provider: 'anthropic',
      data: { type: 'thinking', signature: 's' },
    });

    expect(
      code(
        await http()
          .post(`${URL}/conversations/${reply.conversationId}/confirm`)
          .set(bearer(admin))
          .send({ id: 'another' })
          .expect(409),
      ),
    ).toBe('ASSISTANT_NO_PROPOSAL');
    const done = (
      await http()
        .post(`${URL}/conversations/${reply.conversationId}/confirm`)
        .set(bearer(admin))
        .send({ id: 'tu-create' })
        .expect(200)
    ).body as { ok: boolean; status: number };
    expect(done).toMatchObject({ ok: true, status: 201 });
    expect(await prisma.role.count({ where: { name: 'الدعم' } })).toBe(1);
    // Once is all: the proposal is gone.
    await http()
      .post(`${URL}/conversations/${reply.conversationId}/confirm`)
      .set(bearer(admin))
      .send({ id: 'tu-create' })
      .expect(409);
  });

  it('keeps each person’s conversations their own, and needs assistant:use', async () => {
    const [mine] = (
      (await http().get(`${URL}/conversations`).set(bearer(admin)).expect(200)).body as {
        data: { id: string }[];
      }
    ).data;
    await http().get(`${URL}/conversations/${mine!.id}`).set(bearer(viewer)).expect(403);
    await http().post(`${URL}/conversations`).set(bearer(viewer)).send({ text: 'x' }).expect(403);
    await http().post(`${URL}/conversations`).send({ text: 'x' }).expect(401);
  });

  it('stops once the month’s tokens are spent', async () => {
    const status = (await http().get(URL).set(bearer(admin)).expect(200)).body as {
      used: number;
      limit: number;
    };
    expect(status.used).toBeGreaterThan(0);
    await prisma.assistantUsage.updateMany({ data: { inputTokens: status.limit } });
    expect(
      code(
        await http()
          .post(`${URL}/conversations`)
          .set(bearer(admin))
          .send({ text: 'x' })
          .expect(429),
      ),
    ).toBe('ASSISTANT_BUDGET_EXCEEDED');
  });
});
