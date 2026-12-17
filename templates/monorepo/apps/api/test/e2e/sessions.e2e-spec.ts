import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addPerson,
  bearer,
  createTestApp,
  resetDatabase,
  signIn,
  tokenFor,
  type ErrorBody,
} from './harness';

interface Device {
  id: string;
  device: string | null;
  current: boolean;
}

describe('signed-in devices', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let viewerRole: string;
  const http = () => request(app.getHttpServer());
  const devices = async (token: string) =>
    (await http().get('/api/v1/auth/sessions').set(bearer(token)).expect(200)).body as {
      data: Device[];
      meta: { total: number };
    };

  beforeAll(async () => {
    viewerRole = (await resetDatabase(prisma)).roles.viewer.id;
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lists my devices, marks this one, and signs one out at once', async () => {
    await addPerson(prisma, 'huda@example.com', viewerRole);
    const laptop = await signIn(app, 'huda@example.com', 'Chrome · Windows');
    const phone = await signIn(app, 'huda@example.com', 'iPhone · iOS 18');

    const list = await devices(phone.accessToken);
    expect(list.meta.total).toBe(2);
    expect(list.data.map((d) => [d.device, d.current])).toEqual(
      expect.arrayContaining([
        ['Chrome · Windows', false],
        ['iPhone · iOS 18', true],
      ]),
    );

    const other = list.data.find((d) => !d.current)!;
    await http()
      .delete(`/api/v1/auth/sessions/${other.id}`)
      .set(bearer(phone.accessToken))
      .expect(204);
    // Not at the token's expiry: the very next request.
    await http().get('/api/v1/auth/me').set(bearer(laptop.accessToken)).expect(401);
    await http()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: laptop.refreshToken })
      .expect(401);
    expect((await devices(phone.accessToken)).meta.total).toBe(1);
  });

  it('signs out every other device, keeping this one', async () => {
    await addPerson(prisma, 'omar@example.com', viewerRole);
    const a = await signIn(app, 'omar@example.com');
    const b = await signIn(app, 'omar@example.com');
    const c = await signIn(app, 'omar@example.com');
    await http().delete('/api/v1/auth/sessions').set(bearer(c.accessToken)).expect(204);
    await http().get('/api/v1/auth/me').set(bearer(a.accessToken)).expect(401);
    await http().get('/api/v1/auth/me').set(bearer(b.accessToken)).expect(401);
    await http().get('/api/v1/auth/me').set(bearer(c.accessToken)).expect(200);
    // A refresh keeps the same device.
    const renewed = (
      await http().post('/api/v1/auth/refresh').send({ refreshToken: c.refreshToken }).expect(200)
    ).body as { accessToken: string };
    expect((await devices(renewed.accessToken)).data).toEqual([
      expect.objectContaining({ current: true }),
    ]);
  });

  it("refuses someone else's device, a bad id, and no token", async () => {
    const mine = await signIn(app, 'viewer@example.com');
    const theirs = await signIn(app, 'admin@example.com');
    const theirId = (await devices(theirs.accessToken)).data[0]!.id;
    const res = await http()
      .delete(`/api/v1/auth/sessions/${theirId}`)
      .set(bearer(mine.accessToken))
      .expect(404);
    expect((res.body as ErrorBody).errors[0]!.code).toBe('NOT_FOUND');
    await http().get('/api/v1/auth/me').set(bearer(theirs.accessToken)).expect(200);
    await http()
      .delete('/api/v1/auth/sessions/not-a-uuid')
      .set(bearer(mine.accessToken))
      .expect(400);
    await http().get('/api/v1/auth/sessions').expect(401);
    await http().delete('/api/v1/auth/sessions').expect(401);
  });

  it('pages the list', async () => {
    const s = await signIn(app, 'viewer@example.com');
    const res = await http()
      .get('/api/v1/auth/sessions?page=1&limit=1')
      .set(bearer(s.accessToken))
      .expect(200);
    expect(res.body).toMatchObject({ meta: { page: 1, limit: 1 } });
    await http().get('/api/v1/auth/sessions?limit=500').set(bearer(s.accessToken)).expect(400);
  });

  it('signs out a person whose account is switched off', async () => {
    const admin = await tokenFor(app, prisma, 'admin@example.com');
    const person = await addPerson(prisma, 'lina@example.com', viewerRole);
    const s = await signIn(app, 'lina@example.com');
    await http()
      .patch(`/api/v1/platform/users/${person.id}`)
      .set(bearer(admin))
      .send({ isActive: false })
      .expect(200);
    await http().get('/api/v1/auth/me').set(bearer(s.accessToken)).expect(401);
  });
});
