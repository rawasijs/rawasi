import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addPerson,
  bearer,
  createTestApp,
  PASSWORD,
  resetDatabase,
  signIn,
  tokenFor,
  type ErrorBody,
} from './harness';

type Page<T> = {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
};
type User = {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  staffRole: { name: string } | null;
  // rawasi:feature organizations
  organizations: { name: string; role: string; isOwner: boolean }[];
  // rawasi:end organizations
};

/** Every account in the app, for the people who run it (`/platform/users`, platform keys). */
describe('users (every account)', () => {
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

  it('lists people with search, filters and paging', async () => {
    const all = (await http().get('/api/v1/platform/users').set(bearer(viewer)).expect(200))
      .body as Page<User>;
    expect(all.meta).toEqual({ total: 4, page: 1, limit: 20, totalPages: 1 });
    expect(JSON.stringify(all)).not.toContain('password');

    const found = (
      await http().get('/api/v1/platform/users?search=VIEW').set(bearer(viewer)).expect(200)
    ).body as Page<User>;
    expect(found.data.map((u) => u.email)).toEqual(['viewer@example.com']);
    const inactive = (
      await http().get('/api/v1/platform/users?isActive=false').set(bearer(viewer)).expect(200)
    ).body as Page<User>;
    expect(inactive.data.map((u) => u.email)).toEqual(['inactive@example.com']);
    const paged = (
      await http().get('/api/v1/platform/users?limit=2&page=2').set(bearer(viewer)).expect(200)
    ).body as Page<User>;
    expect(paged.meta).toMatchObject({ total: 4, totalPages: 2 });
    expect(paged.data).toHaveLength(2);
    await http().get('/api/v1/platform/users?limit=500').set(bearer(viewer)).expect(400);
  });

  it('serves a dropdown: active people, the current selection first', async () => {
    const res = (
      await http()
        .get(`/api/v1/platform/users/lookup?includeIds=${seed.users.inactive.id}`)
        .set(bearer(viewer))
        .expect(200)
    ).body as Page<{ id: string; name: string }>;
    expect(res.meta.limit).toBe(15);
    expect(res.data[0]!.id).toBe(seed.users.inactive.id);
    expect(res.data.map((u) => u.id)).toContain(seed.users.admin.id);
  });

  it('needs a token and the permission: someone without a staff role is not the staff', async () => {
    await http().get('/api/v1/platform/users').expect(401);
    const res = await http()
      .post('/api/v1/platform/users')
      .set(bearer(viewer))
      .send({ email: 'x@example.com', name: 'X', password: PASSWORD })
      .expect(403);
    expect(code(res)).toBe('FORBIDDEN');
    const owner = (await signIn(app, 'other@example.com')).accessToken;
    await http().get('/api/v1/platform/users').set(bearer(owner)).expect(403);
  });

  // rawasi:feature organizations
  it('shows the organizations an account belongs to, and its role in each', async () => {
    const res = (
      await http()
        .get(`/api/v1/platform/users/${seed.users.admin.id}`)
        .set(bearer(viewer))
        .expect(200)
    ).body as User;
    expect(res).toMatchObject({
      staffRole: { name: 'Administrator' },
      organizations: [{ name: 'Test Org', role: 'Owner', isOwner: true }],
    });
  });
  // rawasi:end organizations

  it('adds an account, with no staff role unless given one, once per email', async () => {
    const res = await http()
      .post('/api/v1/platform/users')
      .set(bearer(admin))
      .send({ email: 'Sara@Example.com', name: 'سارة', password: PASSWORD })
      .expect(201);
    expect(res.body).toMatchObject({
      email: 'sara@example.com',
      staffRole: null,
      // rawasi:feature organizations
      organizations: [],
      // rawasi:end organizations
      isActive: true,
    });
    const support = await http()
      .post('/api/v1/platform/users')
      .set(bearer(admin))
      .send({
        email: 'support@example.com',
        name: 'Support',
        password: PASSWORD,
        staffRoleId: seed.staffRoles.viewer.id,
      })
      .expect(201);
    expect((support.body as User).staffRole).toMatchObject({ name: 'Viewer' });
    await signIn(app, 'sara@example.com');

    const again = await http()
      .post('/api/v1/platform/users')
      .set(bearer(admin))
      .send({ email: 'sara@example.com', name: 'Sara', password: PASSWORD })
      .expect(409);
    expect((again.body as ErrorBody).errors[0]).toMatchObject({
      code: 'USER_EMAIL_TAKEN',
      field: 'email',
    });
  });

  it('validates input and the role', async () => {
    const bad = await http()
      .post('/api/v1/platform/users')
      .set(bearer(admin))
      .send({ email: 'nope', name: 'S', password: 'short', extra: 1 })
      .expect(400);
    expect((bad.body as ErrorBody).errors.map((e) => e.field)).toEqual(
      expect.arrayContaining(['email', 'name', 'password']),
    );
    const role = await http()
      .post('/api/v1/platform/users')
      .set(bearer(admin))
      .send({
        email: 'r@example.com',
        name: 'Role',
        password: PASSWORD,
        staffRoleId: '00000000-0000-4000-8000-000000000000',
      })
      .expect(400);
    expect((role.body as ErrorBody).errors[0]).toMatchObject({
      code: 'NOT_FOUND',
      field: 'staffRoleId',
    });
  });

  it('reads one person, or 404', async () => {
    await http()
      .get(`/api/v1/platform/users/${seed.users.viewer.id}`)
      .set(bearer(viewer))
      .expect(200);
    await http()
      .get('/api/v1/platform/users/00000000-0000-4000-8000-000000000000')
      .set(bearer(viewer))
      .expect(404);
    await http().get('/api/v1/platform/users/not-a-uuid').set(bearer(viewer)).expect(400);
  });

  const access = (id: string, body: object, token = admin) =>
    http().put(`/api/v1/platform/users/${id}/access`).set(bearer(token)).send(body);
  const mine = async (token: string) =>
    (
      (await http().get('/api/v1/auth/me').set(bearer(token)).expect(200)).body as {
        permissions: string[];
      }
    ).permissions;

  it('gives one person a key and takes another, on top of their role, at once', async () => {
    const { id } = await addPerson(prisma, 'desk@example.com', {
      staffRoleId: seed.staffRoles.viewer.id,
    });
    const token = await tokenFor(app, prisma, 'desk@example.com');
    const fromRole = await mine(token);
    expect(fromRole).toContain('users:view');
    const set = {
      isAdmin: false,
      staffRoleId: seed.staffRoles.viewer.id,
      granted: ['staff-roles:create'],
      denied: ['users:view'],
    };
    const res = await access(id, set).expect(200);
    expect(res.body).toMatchObject({
      staffRole: { name: 'Viewer' },
      granted: ['staff-roles:create'],
      denied: ['users:view'],
      locked: null,
    });
    // Read on every request: the token they hold already obeys it.
    expect(await mine(token)).toEqual(
      [...fromRole.filter((k) => k !== 'users:view'), 'staff-roles:create'].sort(),
    );
    await http().get('/api/v1/platform/users').set(bearer(token)).expect(403);
    await http()
      .post('/api/v1/platform/roles')
      .set(bearer(token))
      .send({ name: 'Beyond', permissions: ['users:delete'] })
      .expect(403)
      .expect((r) => expect(code(r)).toBe('PERMISSION_NOT_YOURS'));
    const listed = (await http().get(`/api/v1/platform/users/${id}`).set(bearer(admin)).expect(200))
      .body as { ownPermissions: number };
    expect(listed.ownPermissions).toBe(2);
    await prisma.user.delete({ where: { id } });
  });

  it('never lets someone change whoever holds more, themselves, or the last administrator', async () => {
    const { id } = await addPerson(prisma, 'lead@example.com', {});
    const none = { isAdmin: false, staffRoleId: null, granted: [], denied: [] };
    await access(id, { ...none, granted: ['users:view', 'users:update'] }).expect(200);
    const lead = await tokenFor(app, prisma, 'lead@example.com');
    const above = await http()
      .patch(`/api/v1/platform/users/${seed.users.admin.id}`)
      .set(bearer(lead))
      .send({ password: 'mine-from-now-on' })
      .expect(403);
    expect(code(above)).toBe('USER_ABOVE_YOU');
    expect(code(await access(id, none, lead).expect(409))).toBe('USER_SELF_CHANGE');
    const second = await addPerson(prisma, 'second@example.com', {});
    await access(second.id, { ...none, isAdmin: true }).expect(200);
    const boss = await tokenFor(app, prisma, 'second@example.com');
    // Two of them removing each other at the same moment: one stays.
    const both = await Promise.all([
      access(second.id, none, admin),
      access(seed.users.admin.id, none, boss),
    ]);
    expect(await prisma.user.count({ where: { isAdmin: true, isActive: true } })).toBe(1);
    expect(both.filter((r) => r.status === 200)).toHaveLength(1);
    await prisma.user.update({
      where: { id: seed.users.admin.id },
      data: { isAdmin: true, roleId: seed.staffRoles.admin.id },
    });
    await prisma.user.deleteMany({ where: { id: { in: [id, second.id] } } });
  });

  it('changes a person; a new password or deactivation signs them out', async () => {
    const s = await signIn(app, 'viewer@example.com');
    const res = await http()
      .patch(`/api/v1/platform/users/${seed.users.viewer.id}`)
      .set(bearer(admin))
      .send({ name: 'Viewer Two', password: 'a-new-long-password' })
      .expect(200);
    expect((res.body as User).name).toBe('Viewer Two');
    await http().post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401);
    // Its sessions end now, so even its unexpired access token is refused.
    await http().get('/api/v1/auth/me').set(bearer(s.accessToken)).expect(401);

    await http()
      .patch(`/api/v1/platform/users/${seed.users.viewer.id}`)
      .set(bearer(admin))
      .send({ isActive: false })
      .expect(200);
    // The access token is still unexpired, but the person is now off: refused at once.
    await http().get('/api/v1/platform/users').set(bearer(viewer)).expect(401);
  });

  it('never lets someone deactivate, re-role or delete themselves', async () => {
    const me = seed.users.admin.id;
    expect(
      code(
        await http()
          .patch(`/api/v1/platform/users/${me}`)
          .set(bearer(admin))
          .send({ isActive: false })
          .expect(409),
      ),
    ).toBe('USER_SELF_CHANGE');
    expect(
      code(
        await http()
          .patch(`/api/v1/platform/users/${me}`)
          .set(bearer(admin))
          .send({ staffRoleId: null })
          .expect(409),
      ),
    ).toBe('USER_SELF_CHANGE');
    expect(
      code(await http().delete(`/api/v1/platform/users/${me}`).set(bearer(admin)).expect(409)),
    ).toBe('USER_SELF_CHANGE');
    await http()
      .patch(`/api/v1/platform/users/${me}`)
      .set(bearer(admin))
      .send({ name: 'Boss' })
      .expect(200);
  });

  it('keeps a mobile per person: normalized, unique, searchable, removable', async () => {
    const res = await http()
      .post('/api/v1/platform/users')
      .set(bearer(admin))
      .send({
        email: 'wafa@example.com',
        name: 'Wafa',
        password: 'a-long-passphrase',
        mobile: '0551239876',
      })
      .expect(201);
    const wafa = res.body as User & { mobile: string | null; twoFactor: boolean };
    expect(wafa).toMatchObject({ mobile: '+966551239876', twoFactor: false });
    const taken = await http()
      .post('/api/v1/platform/users')
      .set(bearer(admin))
      .send({
        email: 'another@example.com',
        name: 'Another',
        password: 'a-long-passphrase',
        mobile: '+966 55 123 9876',
      })
      .expect(409);
    expect(code(taken)).toBe('USER_MOBILE_TAKEN');
    const found = await http()
      .get('/api/v1/platform/users?search=0551239')
      .set(bearer(admin))
      .expect(200);
    expect((found.body as Page<User>).data.map((u) => u.email)).toEqual(['wafa@example.com']);
    await http()
      .post('/api/v1/platform/users')
      .set(bearer(admin))
      .send({ email: 'bad@example.com', name: 'Bad', password: 'a-long-passphrase', mobile: '123' })
      .expect(400);
    const cleared = await http()
      .patch(`/api/v1/platform/users/${wafa.id}`)
      .set(bearer(admin))
      .send({ mobile: null })
      .expect(200);
    expect((cleared.body as { mobile: string | null }).mobile).toBeNull();
  });

  it('deletes a person', async () => {
    await http()
      .delete(`/api/v1/platform/users/${seed.users.inactive.id}`)
      .set(bearer(admin))
      .expect(204);
    await http()
      .delete(`/api/v1/platform/users/${seed.users.inactive.id}`)
      .set(bearer(admin))
      .expect(404);
  });
});
