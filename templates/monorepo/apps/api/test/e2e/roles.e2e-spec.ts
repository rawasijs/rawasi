import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, resetDatabase, signIn, type ErrorBody } from './harness';

type Role = {
  id: string;
  name: string;
  permissions: string[];
  isDefault: boolean;
  usersCount: number;
};

describe('roles', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let seed: Awaited<ReturnType<typeof resetDatabase>>;
  let admin: string;
  let viewer: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  beforeAll(async () => {
    seed = await resetDatabase(prisma);
    app = await createTestApp();
    admin = (await signIn(app, 'admin@example.com')).accessToken;
    viewer = (await signIn(app, 'viewer@example.com')).accessToken;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lists roles with how many hold each', async () => {
    const res = (await http().get('/api/v1/roles').set(bearer(viewer)).expect(200)).body as {
      data: Role[];
      meta: { total: number };
    };
    expect(res.meta.total).toBe(2);
    expect(res.data.find((r) => r.name === 'Viewer')).toMatchObject({
      usersCount: 2,
      isDefault: true,
    });
    await http().get('/api/v1/roles').expect(401);
  });

  it('serves the role picker: 15 a page, search, the chosen role first', async () => {
    const res = (
      await http()
        .get(`/api/v1/roles/lookup?search=adm&includeIds=${seed.roles.viewer.id}`)
        .set(bearer(viewer))
        .expect(200)
    ).body as { data: { id: string; name: string }[]; meta: { limit: number } };
    expect(res.meta.limit).toBe(15);
    expect(res.data.map((r) => r.name)).toEqual(['Viewer', 'Administrator']);
    expect(Object.keys(res.data[0]!).sort()).toEqual(['id', 'name']);
    await http().get('/api/v1/roles/lookup').expect(401);
    await http().get('/api/v1/roles/lookup?limit=500').set(bearer(viewer)).expect(400);
  });

  it('shows the permission catalog for the role editor', async () => {
    const res = (await http().get('/api/v1/roles/permissions').set(bearer(viewer)).expect(200))
      .body as {
      resource: string;
      keys: string[];
    }[];
    expect(res.find((r) => r.resource === 'users')!.keys).toEqual([
      'users:view',
      'users:create',
      'users:update',
      'users:delete',
    ]);
  });

  it('creates a role, the new default taking over', async () => {
    await http()
      .post('/api/v1/roles')
      .set(bearer(viewer))
      .send({ name: 'Sales', permissions: [] })
      .expect(403);
    const res = await http()
      .post('/api/v1/roles')
      .set(bearer(admin))
      .send({ name: ' Sales ', permissions: ['users:view', 'users:view'], isDefault: true })
      .expect(201);
    expect(res.body).toMatchObject({
      name: 'Sales',
      permissions: ['users:view'],
      isDefault: true,
      usersCount: 0,
    });
    expect(
      (await http().get(`/api/v1/roles/${seed.roles.viewer.id}`).set(bearer(admin)).expect(200))
        .body,
    ).toMatchObject({
      isDefault: false,
    });
  });

  it('refuses a taken name, an unknown permission and a bad body', async () => {
    expect(
      code(
        await http()
          .post('/api/v1/roles')
          .set(bearer(admin))
          .send({ name: 'sales', permissions: [] })
          .expect(409),
      ),
    ).toBe('ROLE_NAME_TAKEN');
    const unknown = await http()
      .post('/api/v1/roles')
      .set(bearer(admin))
      .send({ name: 'Ops', permissions: ['rockets:launch'] })
      .expect(400);
    expect((unknown.body as ErrorBody).errors[0]).toMatchObject({
      code: 'UNKNOWN_PERMISSION',
      field: 'permissions',
    });
    await http().post('/api/v1/roles').set(bearer(admin)).send({ name: 'O' }).expect(400);
  });

  it('changes a role, and people feel it on their next request', async () => {
    await http()
      .patch(`/api/v1/roles/${seed.roles.viewer.id}`)
      .set(bearer(admin))
      .send({ permissions: ['users:view', 'users:create'] })
      .expect(200);
    await http()
      .post('/api/v1/users')
      .set(bearer(viewer))
      .send({ email: 'new@example.com', name: 'New', password: 'a-long-passphrase' })
      .expect(201);
    await http()
      .patch('/api/v1/roles/00000000-0000-4000-8000-000000000000')
      .set(bearer(admin))
      .send({ name: 'X1' })
      .expect(404);
  });

  it('deletes only a role nobody holds', async () => {
    expect(
      code(
        await http().delete(`/api/v1/roles/${seed.roles.viewer.id}`).set(bearer(admin)).expect(409),
      ),
    ).toBe('ROLE_IN_USE');
    const ops = (
      await http()
        .post('/api/v1/roles')
        .set(bearer(admin))
        .send({ name: 'Ops', permissions: [] })
        .expect(201)
    ).body as Role;
    await http().delete(`/api/v1/roles/${ops.id}`).set(bearer(admin)).expect(204);
    await http().get(`/api/v1/roles/${ops.id}`).set(bearer(admin)).expect(404);
  });
});
