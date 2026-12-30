import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import { bearer, createTestApp, resetDatabase, sent, tokenFor, type ErrorBody } from './harness';

const AT = '/api/v1/sending';

describe('email and SMS set from the admin', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
  });
  afterEach(() => vi.unstubAllGlobals());
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('are seen by whoever may see them, and changed or tried by whoever may change them', async () => {
    await http().get(AT).set(bearer(viewer)).expect(200);
    const other = await tokenFor(app, prisma, 'other@example.com');
    await http().get(AT).set(bearer(other)).expect(403);
    await http().post(`${AT}/email/test`).set(bearer(viewer)).send({}).expect(403);
    await http().put(`${AT}/email`).set(bearer(viewer)).send({ provider: 'x' }).expect(403);
    await http().delete(`${AT}/email`).set(bearer(viewer)).expect(403);
    await http().put(`${AT}/fax`).set(bearer(admin)).send({ provider: 'x' }).expect(400);
  });

  it('send the app’s emails through the provider set here, and through the server’s again after', async () => {
    const wrong = await http()
      .put(`${AT}/email`)
      .set(bearer(admin))
      .send({ provider: 'resend', values: { from: 'nobody' } })
      .expect(400);
    expect((wrong.body as ErrorBody).errors.map((e) => e.field)).toEqual(['apiKey', 'from']);

    const values = { apiKey: 're_a_very_secret_key_1234', from: 'Acme <no-reply@example.com>' };
    const saved = await http()
      .put(`${AT}/email`)
      .set(bearer(admin))
      .send({ provider: 'resend', values })
      .expect(200);
    expect(saved.body).toMatchObject({ source: 'admin', provider: 'resend', lastTest: null });
    const kept = await prisma.sendingSetting.findFirstOrThrow({ where: { service: 'email' } });
    expect(JSON.stringify([saved.body, kept])).not.toContain('re_a_very');

    const resend = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ id: 'm1' }), { status: 200 })),
    );
    vi.stubGlobal('fetch', resend);
    const went = await http().post(`${AT}/email/test`).set(bearer(admin)).send({}).expect(200);
    expect(went.body).toMatchObject({ result: 'ok', code: 'EMAIL_SENT' });
    const [url, init] = resend.mock.calls[0]!;
    expect(url).toContain('resend.com');
    expect(init.body as string).toContain('admin@example.com');

    // A message of the app's own goes the same way.
    const before = (await sent(app)).emails.length;
    await http().post('/api/v1/auth/password/forgot').send({ email: 'viewer@example.com' });
    expect((await sent(app)).emails).toHaveLength(before);
    expect(resend).toHaveBeenCalledTimes(2);

    await http().delete(`${AT}/email`).set(bearer(admin)).expect(200);
    const logged = await http().post(`${AT}/email/test`).set(bearer(admin)).send({}).expect(200);
    expect(logged.body).toMatchObject({ code: 'PRETEND' });
    expect(resend).toHaveBeenCalledTimes(2);
  });

  it('keep one provider in use at a time', async () => {
    const put = (body: object) => http().put(`${AT}/sms`).set(bearer(admin)).send(body).expect(200);
    await put({ provider: 'taqnyat', values: { apiKey: 'k1', sender: 'Acme' } });
    await put({ provider: 'none' });
    expect(await prisma.sendingSetting.count({ where: { service: 'sms' } })).toBe(2);
    expect(await prisma.sendingSetting.count({ where: { activeOf: 'sms' } })).toBe(1);
  });
});
