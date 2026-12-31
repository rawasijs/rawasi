import { generateKeyPairSync } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import { Device } from './device';
import {
  addPerson,
  bearer,
  createTestApp,
  PASSWORD,
  resetDatabase,
  tokenFor,
  type ErrorBody,
} from './harness';

const URL = '/api/v1/auth/passkeys';
interface Asked {
  id: string;
  options: { challenge: string; rpId?: string; excludeCredentials?: { id: string }[] };
}
interface Kept {
  id: string;
  name: string;
  lastUsedAt: string | null;
}

describe('signing in with a passkey', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let made = 0;
  const http = () => request(app.getHttpServer());
  const codeOf = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  const start = async (token: string) =>
    (
      await http()
        .post(`${URL}/options`)
        .set(bearer(token))
        .send({ password: PASSWORD })
        .expect(200)
    ).body as Asked;
  const keep = (token: string, id: string, response: object, name = 'جوالي') =>
    http().post(URL).set(bearer(token)).send({ id, response, name });
  /** Someone with a passkey on a device of theirs. */
  const person = async () => {
    const email = `passkey-${(made += 1)}@example.com`;
    await addPerson(prisma, email);
    const token = await tokenFor(app, prisma, email);
    const device = new Device();
    const { id, options } = await start(token);
    const kept = (await keep(token, id, device.make(options)).expect(201)).body as Kept;
    return { email, token, device, kept };
  };
  const ask = async () => (await http().post(`${URL}/sign-in/options`).expect(200)).body as Asked;
  const signIn = (id: string, response: object) =>
    http().post(`${URL}/sign-in`).send({ id, response, device: 'Chrome · Android' });

  beforeAll(async () => {
    await resetDatabase(prisma);
    // Many sign-ins from one address: the limit is auth.e2e-spec's to try.
    app = await createTestApp((b) =>
      b.overrideProvider(ThrottlerStorage).useValue({
        increment: () => ({
          totalHits: 1,
          timeToExpire: 0,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
      }),
    );
  });
  beforeEach(async () => {
    await prisma.passkeyChallenge.deleteMany();
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('is added after the password, listed, and signs its person in without one', async () => {
    const { email, token, device, kept } = await person();
    expect(kept).toMatchObject({ name: 'جوالي', lastUsedAt: null });
    const { id, options } = await ask();
    // Nothing says who has an account here.
    expect(options).not.toHaveProperty('allowCredentials');
    const session = (await signIn(id, device.sign(options)).expect(200)).body as {
      accessToken: string;
      user: { email: string };
    };
    expect(session.user.email).toBe(email);
    const mine = await http().get(URL).set(bearer(session.accessToken)).expect(200);
    expect(mine.body).toHaveLength(1);
    expect((mine.body as Kept[])[0]!.lastUsedAt).not.toBeNull();
    expect(JSON.stringify(mine.body)).not.toMatch(/key|credential/i);
    // The device is among those signed in.
    const sessions = await http().get('/api/v1/auth/sessions').set(bearer(token)).expect(200);
    expect(JSON.stringify(sessions.body)).toContain('Chrome · Android');
  });

  it('stands for the second step too: the device checked who holds it', async () => {
    const { email, device } = await person();
    await prisma.user.update({ where: { email }, data: { totpEnabledAt: new Date() } });
    const first = await ask();
    await signIn(first.id, device.sign(first.options)).expect(200);
    device.checks = false;
    const second = await ask();
    const res = await signIn(second.id, device.sign(second.options)).expect(401);
    expect(codeOf(res)).toBe('PASSKEY_REFUSED');
  });

  it('adds none without the password, nor for another person, nor the same twice', async () => {
    const { token, device } = await person();
    const wrong = await http()
      .post(`${URL}/options`)
      .set(bearer(token))
      .send({ password: 'not-it-at-all' })
      .expect(400);
    expect(codeOf(wrong)).toBe('CURRENT_PASSWORD_WRONG');
    await http().post(`${URL}/options`).send({ password: PASSWORD }).expect(401);

    const asked = await start(token);
    expect(asked.options.excludeCredentials).toHaveLength(1);
    const other = await person();
    // What one was asked is not another's to answer.
    await keep(other.token, asked.id, new Device().make(asked.options)).expect(400);
    // Nor is the same device kept twice, for anyone.
    const again = await start(other.token);
    const res = await keep(other.token, again.id, device.make(again.options)).expect(400);
    expect(codeOf(res)).toBe('PASSKEY_REFUSED');
  });

  it('answers a challenge once, and in time', async () => {
    const { device } = await person();
    const { id, options } = await ask();
    const answer = device.sign(options);
    const both = await Promise.all([signIn(id, answer), signIn(id, answer)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 401]);
    const late = await ask();
    await prisma.passkeyChallenge.update({
      where: { id: late.id },
      data: { expiresAt: new Date(0) },
    });
    await signIn(late.id, device.sign(late.options)).expect(401);
  });

  it('refuses another page’s, another key’s, a copy’s, and what is not an answer', async () => {
    const { device, token } = await person();
    const tried = async (answer: (options: Asked['options']) => object) => {
      const { id, options } = await ask();
      return (await signIn(id, answer(options))).status;
    };
    // A page that looks like the app's, at another address.
    const elsewhere = new Device('https://example.org', 'example.org');
    const asked = await start(token);
    await keep(token, asked.id, elsewhere.make(asked.options)).expect(400);
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    expect(await tried((o) => device.sign(o, privateKey))).toBe(401);
    expect(await tried(() => device.sign({ challenge: 'bm90LWl0' }))).toBe(401);
    expect(await tried((o) => new Device().sign(o))).toBe(401);
    expect(await tried(() => ({}))).toBe(401);
    expect(await tried((o) => device.sign(o))).toBe(200);
    // One that signed fewer times than it did before is a copy of it.
    device.counter = 0;
    expect(await tried((o) => device.sign(o))).toBe(401);
  });

  it('signs nobody in once it is removed, or its person may not sign in', async () => {
    const { email, token, device, kept } = await person();
    const other = await person();
    await http().delete(`${URL}/${kept.id}`).set(bearer(other.token)).expect(404);
    await prisma.user.update({ where: { email }, data: { isActive: false } });
    const off = await ask();
    await signIn(off.id, device.sign(off.options)).expect(401);
    await prisma.user.update({ where: { email }, data: { isActive: true } });
    await http().delete(`${URL}/${kept.id}`).set(bearer(token)).expect(204);
    const gone = await ask();
    await signIn(gone.id, device.sign(gone.options)).expect(401);
  });
});
