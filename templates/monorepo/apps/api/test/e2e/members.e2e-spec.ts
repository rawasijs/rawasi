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
  tokenFor,
  type ErrorBody,
} from './harness';

type Member = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: { id: string; name: string; isOwner: boolean };
  teams: { name: string }[];
};
type Page<T> = { data: T[]; meta: { total: number; limit: number } };
const URL = '/api/v1/members';

/** The people of an organization (`/members`): their roles, and the owners' rules. */
describe('members', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let seed: Awaited<ReturnType<typeof resetDatabase>>;
  let owner: string;
  let viewer: string;
  let other: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const find = async (email: string) =>
    (
      (await http().get(`${URL}?search=${email}`).set(bearer(owner)).expect(200))
        .body as Page<Member>
    ).data[0]!;

  beforeAll(async () => {
    seed = await resetDatabase(prisma);
    app = await createTestApp();
    owner = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    other = await tokenFor(app, prisma, 'other@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lists this organization’s members only, with search, filters and paging', async () => {
    const all = (await http().get(URL).set(bearer(viewer)).expect(200)).body as Page<Member>;
    expect(all.data.map((m) => m.email)).toEqual([
      'admin@example.com',
      'inactive@example.com',
      'viewer@example.com',
    ]);
    expect(JSON.stringify(all)).not.toContain('password');
    const owners = (
      await http().get(`${URL}?roleId=${seed.roles.owner.id}`).set(bearer(viewer)).expect(200)
    ).body as Page<Member>;
    expect(owners.data.map((m) => m.email)).toEqual(['admin@example.com']);
    const theirs = (await http().get(URL).set(bearer(other, seed.other.id)).expect(200))
      .body as Page<Member>;
    expect(theirs.data.map((m) => m.email)).toEqual(['other@example.com']);
    await http().get(`${URL}?limit=500`).set(bearer(viewer)).expect(400);
    await http().get(URL).expect(401);
  });

  it('finds a member by a name written in the other language', async () => {
    const { id } = await addPerson(prisma, 'k@example.com', { roleId: seed.roles.member.id });
    await prisma.user.update({ where: { id }, data: { name: 'خالد العتيبي' } });
    for (const path of [URL, `${URL}/lookup`])
      for (const search of ['Khaled', 'khalid alotaibi', 'خالد']) {
        const found = (await http().get(path).query({ search }).set(bearer(viewer)).expect(200))
          .body as Page<{ name: string }>;
        expect(
          found.data.map((m) => m.name),
          `${path} ${search}`,
        ).toEqual(['خالد العتيبي']);
      }
    await prisma.user.delete({ where: { id } });
  });

  it('serves a picker of active members by the person’s id, the chosen first', async () => {
    const res = (
      await http()
        .get(`${URL}/lookup?includeIds=${seed.users.inactive.id}`)
        .set(bearer(viewer))
        .expect(200)
    ).body as Page<{ id: string; name: string }>;
    expect(res.meta.limit).toBe(15);
    expect(res.data[0]!.id).toBe(seed.users.inactive.id);
    expect(res.data.map((m) => m.id)).toEqual([
      seed.users.inactive.id,
      seed.users.admin.id,
      seed.users.viewer.id,
    ]);
  });

  it('reads a member of this organization, never one of another', async () => {
    const viewerMember = await find('viewer@example.com');
    await http().get(`${URL}/${viewerMember.id}`).set(bearer(viewer)).expect(200);
    await http().get(`${URL}/${viewerMember.id}`).set(bearer(other, seed.other.id)).expect(404);
    await http().get(`${URL}/not-a-uuid`).set(bearer(viewer)).expect(400);
  });

  it('gives a member another role of this organization only', async () => {
    const viewerMember = await find('viewer@example.com');
    await http()
      .patch(`${URL}/${viewerMember.id}`)
      .set(bearer(viewer))
      .send({ roleId: seed.roles.manager.id })
      .expect(403);
    const elsewhere = await http()
      .patch(`${URL}/${viewerMember.id}`)
      .set(bearer(owner))
      .send({ roleId: seed.other.roles.manager.id })
      .expect(400);
    expect((elsewhere.body as ErrorBody).errors[0]).toMatchObject({
      code: 'NOT_FOUND',
      field: 'roleId',
    });
    const changed = (
      await http()
        .patch(`${URL}/${viewerMember.id}`)
        .set(bearer(owner))
        .send({ roleId: seed.roles.manager.id })
        .expect(200)
    ).body as Member;
    expect(changed.role).toMatchObject({ name: 'Manager', isOwner: false });
    // The new role counts on the viewer's next request.
    await http().post('/api/v1/teams').set(bearer(viewer)).send({ name: 'Sales' }).expect(201);
  });

  it('keeps the owners’ rules: only an owner makes one, the last one stays, nobody re-roles themselves', async () => {
    const viewerMember = await find('viewer@example.com'); // a Manager now
    const ownerMember = await find('admin@example.com');
    expect(
      code(
        await http()
          .patch(`${URL}/${ownerMember.id}`)
          .set(bearer(viewer))
          .send({ roleId: seed.roles.member.id })
          .expect(403),
      ),
    ).toBe('ORGANIZATION_OWNER_ONLY');
    expect(
      code(
        await http()
          .patch(`${URL}/${viewerMember.id}`)
          .set(bearer(viewer))
          .send({ roleId: seed.roles.member.id })
          .expect(409),
      ),
    ).toBe('ORGANIZATION_SELF_CHANGE');
    expect(
      code(
        await http()
          .patch(`${URL}/${ownerMember.id}`)
          .set(bearer(owner))
          .send({ roleId: seed.roles.member.id })
          .expect(409),
      ),
    ).toBe('ORGANIZATION_LAST_OWNER');
    // A second owner, then the first one may step down.
    await http()
      .patch(`${URL}/${viewerMember.id}`)
      .set(bearer(owner))
      .send({ roleId: seed.roles.owner.id })
      .expect(200);
    await http()
      .patch(`${URL}/${ownerMember.id}`)
      .set(bearer(owner))
      .send({ roleId: seed.roles.manager.id })
      .expect(200);
    expect((await find('admin@example.com')).role.name).toBe('Manager');
    await http()
      .patch(`${URL}/${ownerMember.id}`)
      .set(bearer(viewer))
      .send({ roleId: seed.roles.owner.id })
      .expect(200);
  });

  it('takes a member out (their account stays), never oneself, an owner only by an owner', async () => {
    await addPerson(prisma, 'sami@example.com', { roleId: seed.roles.member.id });
    const sami = await find('sami@example.com');
    const ownerMember = await find('admin@example.com');
    expect(
      code(await http().delete(`${URL}/${ownerMember.id}`).set(bearer(owner)).expect(409)),
    ).toBe('ORGANIZATION_SELF_CHANGE');
    await http().delete(`${URL}/${sami.id}`).set(bearer(other, seed.other.id)).expect(404);
    await http().delete(`${URL}/${sami.id}`).set(bearer(viewer)).expect(204);
    await http().delete(`${URL}/${sami.id}`).set(bearer(viewer)).expect(404);
    expect(await prisma.user.count({ where: { email: 'sami@example.com' } })).toBe(1);
    const samiToken = await tokenFor(app, prisma, 'sami@example.com');
    expect(code(await http().get(URL).set(bearer(samiToken)).expect(403))).toBe(
      'ORGANIZATION_NOT_MEMBER',
    );
  });

  it('gives one member a key and takes another, in this organization only', async () => {
    const { id: userId } = await addPerson(prisma, 'clerk@example.com', {
      roleId: seed.roles.member.id,
    });
    const member = await find('clerk@example.com');
    const token = await tokenFor(app, prisma, 'clerk@example.com');
    const keysOf = async () =>
      (
        (await http().get('/api/v1/auth/me').set(bearer(token)).expect(200)).body as {
          organizations: { permissions: string[] }[];
        }
      ).organizations[0]!.permissions;
    expect(await keysOf()).not.toContain('teams:create');
    const set = (body: object, by = owner) =>
      http().put(`${URL}/${member.id}/access`).set(bearer(by)).send(body);
    const res = await set({
      roleId: seed.roles.member.id,
      granted: ['teams:create'],
      denied: ['members:view'],
    }).expect(200);
    expect(res.body).toMatchObject({ granted: ['teams:create'], denied: ['members:view'] });
    expect(await keysOf()).toContain('teams:create');
    await http().get(URL).set(bearer(token)).expect(403);
    await http().post('/api/v1/teams').set(bearer(token)).send({ name: 'Desk' }).expect(201);
    expect(await find('clerk@example.com')).toMatchObject({ ownPermissions: 2 });
    // The platform's keys are never an organization's to give.
    const platform = await set({
      roleId: seed.roles.member.id,
      granted: ['users:view'],
      denied: [],
    }).expect(400);
    expect(code(platform)).toBe('UNKNOWN_PERMISSION');
    await http().get(`${URL}/${member.id}/access`).set(bearer(other, seed.other.id)).expect(404);
    await prisma.user.delete({ where: { id: userId } });
  });
});
