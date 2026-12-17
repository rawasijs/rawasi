import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, resetDatabase, signIn, type ErrorBody } from './harness';

type Role = { id: string; name: string; permissions: string[]; usersCount: number };
const URL = '/api/v1/platform/roles';

/** The app's own staff roles (`/platform/roles`): their keys count in every organization. */
describe('staff roles', () => {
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

  it('lists staff roles with how many hold each; an organization’s owner sees none', async () => {
    const res = (await http().get(URL).set(bearer(viewer)).expect(200)).body as {
      data: Role[];
      meta: { total: number };
    };
    expect(res.meta.total).toBe(2);
    expect(res.data.find((r) => r.name === 'Administrator')).toMatchObject({ usersCount: 1 });
    await http().get(URL).expect(401);
    const owner = (await signIn(app, 'other@example.com')).accessToken;
    await http().get(URL).set(bearer(owner)).expect(403);
  });

  it('serves the role picker: 15 a page, search, the chosen role first', async () => {
    const res = (
      await http()
        .get(`${URL}/lookup?search=adm&includeIds=${seed.staffRoles.viewer.id}`)
        .set(bearer(viewer))
        .expect(200)
    ).body as { data: { id: string; name: string }[]; meta: { limit: number } };
    expect(res.meta.limit).toBe(15);
    expect(res.data.map((r) => r.name)).toEqual(['Viewer', 'Administrator']);
    await http().get(`${URL}/lookup?limit=500`).set(bearer(viewer)).expect(400);
  });

  it('shows the whole catalog, marking the platform’s keys', async () => {
    const res = (await http().get(`${URL}/permissions`).set(bearer(viewer)).expect(200)).body as {
      resource: string;
      keys: string[];
      platform: boolean;
    }[];
    expect(res.find((r) => r.resource === 'users')).toMatchObject({
      keys: ['users:view', 'users:create', 'users:update', 'users:delete'],
      platform: true,
    });
    expect(res.find((r) => r.resource === 'members')).toMatchObject({ platform: false });
  });

  it('creates a role with any key, refusing a taken name, an unknown key and a bad body', async () => {
    await http()
      .post(URL)
      .set(bearer(viewer))
      .send({ name: 'Support', permissions: [] })
      .expect(403);
    const res = await http()
      .post(URL)
      .set(bearer(admin))
      .send({
        name: ' Support ',
        permissions: ['members:view', 'organizations:view', 'members:view'],
      })
      .expect(201);
    expect(res.body).toMatchObject({
      name: 'Support',
      permissions: ['members:view', 'organizations:view'],
      usersCount: 0,
    });
    expect(
      code(
        await http()
          .post(URL)
          .set(bearer(admin))
          .send({ name: 'support', permissions: [] })
          .expect(409),
      ),
    ).toBe('ROLE_NAME_TAKEN');
    const unknown = await http()
      .post(URL)
      .set(bearer(admin))
      .send({ name: 'Ops', permissions: ['rockets:launch'] })
      .expect(400);
    expect((unknown.body as ErrorBody).errors[0]).toMatchObject({
      code: 'UNKNOWN_PERMISSION',
      field: 'permissions',
    });
    await http().post(URL).set(bearer(admin)).send({ name: 'O' }).expect(400);
  });

  it('changes a role, and its staff feel it on their next request, in every organization', async () => {
    const support = (
      await http()
        .post(URL)
        .set(bearer(admin))
        .send({ name: 'Helpdesk', permissions: [] })
        .expect(201)
    ).body as Role;
    const helper = await prisma.user.create({
      data: {
        email: 'helper@example.com',
        name: 'Helper',
        passwordHash: seed.users.admin.passwordHash,
        roleId: support.id,
      },
    });
    const token = (await signIn(app, helper.email)).accessToken;
    // Not a member of the other organization: kept out until the role holds a key there.
    await http().get('/api/v1/members').set(bearer(token, seed.other.id)).expect(403);
    await http()
      .patch(`${URL}/${support.id}`)
      .set(bearer(admin))
      .send({ permissions: ['members:view'] })
      .expect(200);
    await http().get('/api/v1/members').set(bearer(token, seed.other.id)).expect(200);
    await http()
      .patch(`${URL}/00000000-0000-4000-8000-000000000000`)
      .set(bearer(admin))
      .send({ name: 'X1' })
      .expect(404);
  });

  it('deletes only a role nobody holds', async () => {
    expect(
      code(
        await http().delete(`${URL}/${seed.staffRoles.admin.id}`).set(bearer(admin)).expect(409),
      ),
    ).toBe('ROLE_IN_USE');
    const ops = (
      await http().post(URL).set(bearer(admin)).send({ name: 'Ops', permissions: [] }).expect(201)
    ).body as Role;
    await http().delete(`${URL}/${ops.id}`).set(bearer(admin)).expect(204);
    await http().get(`${URL}/${ops.id}`).set(bearer(admin)).expect(404);
  });
});
