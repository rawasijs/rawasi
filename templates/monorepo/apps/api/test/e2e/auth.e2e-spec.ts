import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bearer,
  createTestApp,
  PASSWORD,
  resetDatabase,
  signIn,
  // rawasi:feature organizations
  TEST_ORGANIZATION_ID,
  // rawasi:end organizations
  type ErrorBody,
} from './harness';

describe('auth', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('answers health checks without signing in', async () => {
    await http().get('/api/v1/health').expect(200, { status: 'ok' });
    expect((await http().get('/api/v1/health/ready').expect(200)).body).toEqual({
      status: 'ok',
      checks: { database: 'ok' },
    });
  });

  it('signs in (email in any case) and says who I am', async () => {
    const res = await http()
      .post('/api/v1/auth/login')
      .send({ email: ' Admin@Example.com ', password: PASSWORD })
      .expect(200);
    const body = res.body as {
      accessToken: string;
      expiresIn: number;
      user: { permissions: string[] };
    };
    expect(body.expiresIn).toBe(900);
    expect(body.user.permissions).toContain('users:create');
    const me = await http().get('/api/v1/auth/me').set(bearer(body.accessToken)).expect(200);
    expect(me.body).toMatchObject({
      email: 'admin@example.com',
      staffRole: { name: 'Administrator' },
      // rawasi:feature organizations
      organizations: [
        { id: TEST_ORGANIZATION_ID, name: 'Test Org', role: { name: 'Owner', isOwner: true } },
      ],
      // rawasi:end organizations
    });
  });

  it('refuses a wrong password, an unknown email and a deactivated person alike', async () => {
    for (const [email, password] of [
      ['admin@example.com', 'wrong-password'],
      ['nobody@example.com', PASSWORD],
      ['inactive@example.com', PASSWORD],
    ]) {
      const res = await http().post('/api/v1/auth/login').send({ email, password }).expect(401);
      expect((res.body as ErrorBody).errors[0]!.code).toBe('INVALID_CREDENTIALS');
    }
  });

  it('validates the body', async () => {
    const res = await http().post('/api/v1/auth/login').send({ email: 'not-an-email' }).expect(400);
    expect((res.body as ErrorBody).errors.map((e) => e.field)).toEqual(
      expect.arrayContaining(['email', 'password']),
    );
  });

  it('needs a token, and a valid one', async () => {
    expect(
      ((await http().get('/api/v1/auth/me').expect(401)).body as ErrorBody).errors[0]!.code,
    ).toBe('UNAUTHENTICATED');
    await http().get('/api/v1/auth/me').set(bearer('not.a.jwt')).expect(401);
  });

  it('rotates refresh tokens and revokes the family when a spent one comes back', async () => {
    const first = await signIn(app, 'viewer@example.com');
    const second = (
      await http()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: first.refreshToken })
        .expect(200)
    ).body as { refreshToken: string; accessToken: string };
    expect(second.refreshToken).not.toBe(first.refreshToken);
    await http().get('/api/v1/auth/me').set(bearer(second.accessToken)).expect(200);

    // The spent token again at once: the browser that never got the answer. It carries on.
    await http()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.refreshToken })
      .expect(200);

    // The same a minute later: stolen, so the whole family stops, including the newest token.
    await prisma.refreshToken.updateMany({
      where: { usedAt: { not: null } },
      data: { usedAt: new Date(Date.now() - 60_000) },
    });
    await http()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.refreshToken })
      .expect(401);
    await http()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: second.refreshToken })
      .expect(401);
  });

  it('signs out', async () => {
    const s = await signIn(app, 'viewer@example.com');
    await http().post('/api/v1/auth/logout').send({ refreshToken: s.refreshToken }).expect(204);
    await http().post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401);
  });

  it('answers errors in Arabic for an Arabic client', async () => {
    const res = await http().get('/api/v1/auth/me').set('accept-language', 'ar').expect(401);
    expect((res.body as { message: string }).message).toMatch(/[؀-ۿ]/);
  });

  it('lets a whole office reload its pages: refreshing has no sign-in limit', async () => {
    let { refreshToken } = await signIn(app, 'viewer@example.com');
    for (let i = 0; i < 15; i++)
      ({ refreshToken } = (
        await http().post('/api/v1/auth/refresh').send({ refreshToken }).expect(200)
      ).body as { refreshToken: string });
  });

  // Last: it uses up this file's sign-in allowance.
  it('limits sign-in attempts per address', async () => {
    let status = 0;
    for (let i = 0; i < 12 && status !== 429; i++) {
      status = (
        await http().post('/api/v1/auth/login').send({ email: 'x@example.com', password: 'x' })
      ).status;
    }
    expect(status).toBe(429);
  });
});
