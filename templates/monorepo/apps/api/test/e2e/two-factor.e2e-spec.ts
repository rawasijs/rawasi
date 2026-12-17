import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import { totpCodeAt, totpStep } from '@rawasi/server';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addPerson,
  bearer,
  createTestApp,
  PASSWORD,
  resetDatabase,
  tokenFor,
  type ErrorBody,
} from './harness';

/** The app's code `ahead` steps from now: each use needs a later step than the last. */
const codeFor = (secret: string, ahead = 0) => totpCodeAt(secret, totpStep(new Date()) + ahead);

describe('two-step sign-in', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let viewerRole: string;
  const http = () => request(app.getHttpServer());
  const codeOf = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const login = (email: string, code?: string) =>
    http().post('/api/v1/auth/login').send({ email, password: PASSWORD, code });

  /** A person with two-step sign-in on: their secret and recovery codes. */
  async function withTwoFactor(email: string) {
    await addPerson(prisma, email, viewerRole);
    const accessToken = await tokenFor(app, prisma, email);
    const setup = (
      await http().post('/api/v1/auth/two-factor/setup').set(bearer(accessToken)).expect(200)
    ).body as { secret: string; otpauthUrl: string; qrCode: string };
    const { recoveryCodes } = (
      await http()
        .post('/api/v1/auth/two-factor/enable')
        .set(bearer(accessToken))
        .send({ code: codeFor(setup.secret) })
        .expect(200)
    ).body as { recoveryCodes: string[] };
    return { accessToken, setup, recoveryCodes };
  }

  beforeAll(async () => {
    viewerRole = (await resetDatabase(prisma)).roles.viewer.id;
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('sets up with a QR code, turns on with a code, and hands out recovery codes once', async () => {
    const { accessToken, setup, recoveryCodes } = await withTwoFactor('amal@example.com');
    expect(setup.otpauthUrl).toMatch(/^otpauth:\/\/totp\/.*amal%40example\.com/);
    expect(setup.qrCode).toMatch(/^data:image\/png;base64,/);
    expect(recoveryCodes).toHaveLength(10);
    expect(new Set(recoveryCodes).size).toBe(10);
    const me = (await http().get('/api/v1/auth/me').set(bearer(accessToken)).expect(200)).body as {
      twoFactor: boolean;
    };
    expect(me.twoFactor).toBe(true);
    // The secret is sealed at rest, never stored as the app shows it.
    const row = await prisma.user.findUniqueOrThrow({ where: { email: 'amal@example.com' } });
    expect(row.totpSecret).not.toContain(setup.secret);
  });

  it('asks for the code after the password, and never takes one code twice', async () => {
    const { setup } = await withTwoFactor('basim@example.com');
    expect(codeOf(await login('basim@example.com').expect(401))).toBe('MFA_REQUIRED');
    const next = codeFor(setup.secret, 1);
    expect(
      codeOf(await login('basim@example.com', next === '000000' ? '111111' : '000000').expect(401)),
    ).toBe('MFA_INVALID');
    await login('basim@example.com', next).expect(200);
    expect(codeOf(await login('basim@example.com', next).expect(401))).toBe('MFA_INVALID');
  });

  it('signs in once with each recovery code, and turns off with one', async () => {
    const { accessToken, recoveryCodes } = await withTwoFactor('dana@example.com');
    await login('dana@example.com', recoveryCodes[0]!.toUpperCase()).expect(200);
    expect(codeOf(await login('dana@example.com', recoveryCodes[0]).expect(401))).toBe(
      'MFA_INVALID',
    );

    await http()
      .post('/api/v1/auth/two-factor/disable')
      .set(bearer(accessToken))
      .send({ code: recoveryCodes[1] })
      .expect(204);
    await login('dana@example.com').expect(200);
    expect(
      await prisma.recoveryCode.count({ where: { user: { email: 'dana@example.com' } } }),
    ).toBe(0);
  });

  it('refuses the steps out of order, and a wrong code', async () => {
    await addPerson(prisma, 'fahad@example.com', viewerRole);
    const accessToken = await tokenFor(app, prisma, 'fahad@example.com');
    const call = (path: string, body?: object) =>
      http().post(`/api/v1/auth/two-factor/${path}`).set(bearer(accessToken)).send(body);
    expect(codeOf(await call('enable', { code: '123456' }).expect(409))).toBe('MFA_SETUP_REQUIRED');
    expect(codeOf(await call('disable', { code: '123456' }).expect(409))).toBe('MFA_NOT_ENABLED');
    const { secret } = (await call('setup').expect(200)).body as { secret: string };
    const wrong = codeFor(secret) === '000000' ? '111111' : '000000';
    expect(codeOf(await call('enable', { code: wrong }).expect(400))).toBe('MFA_INVALID');
    await call('enable', { code: codeFor(secret) }).expect(200);
    expect(codeOf(await call('setup').expect(409))).toBe('MFA_ALREADY_ENABLED');
    await call('enable', { code: 'x' }).expect(400);
    await http().post('/api/v1/auth/two-factor/setup').expect(401);
  });

  it('gives each person a few tries at a time', async () => {
    await addPerson(prisma, 'ghada@example.com', viewerRole);
    const accessToken = await tokenFor(app, prisma, 'ghada@example.com');
    const { secret } = (
      await http().post('/api/v1/auth/two-factor/setup').set(bearer(accessToken)).expect(200)
    ).body as { secret: string };
    const wrong = codeFor(secret) === '000000' ? '111111' : '000000';
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++)
      statuses.push(
        (
          await http()
            .post('/api/v1/auth/two-factor/enable')
            .set(bearer(accessToken))
            .send({ code: wrong })
        ).status,
      );
    expect(statuses).toEqual([400, 400, 400, 400, 400, 429]);
  });

  it('can be turned off for someone by an administrator (a lost phone)', async () => {
    await withTwoFactor('hind@example.com');
    const admin = await tokenFor(app, prisma, 'admin@example.com');
    const person = await prisma.user.findUniqueOrThrow({ where: { email: 'hind@example.com' } });
    const res = await http()
      .patch(`/api/v1/platform/users/${person.id}`)
      .set(bearer(admin))
      .send({ twoFactor: false })
      .expect(200);
    expect((res.body as { twoFactor: boolean }).twoFactor).toBe(false);
    await login('hind@example.com').expect(200);
    await http()
      .patch(`/api/v1/platform/users/${person.id}`)
      .set(bearer(admin))
      .send({ twoFactor: true })
      .expect(400);
  });
});
