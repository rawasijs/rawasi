import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORGANIZATION_KEYS } from '../../src/common/permissions';
import { addPerson, bearer, createTestApp, resetDatabase, signIn, type ErrorBody } from './harness';

type Role = {
  id: string;
  name: string;
  permissions: string[];
  isOwner: boolean;
  isDefault: boolean;
  membersCount: number;
};
type Page<T> = { data: T[]; meta: { total: number; limit: number } };
const URL = '/api/v1/roles';

/** An organization's own roles (`/roles`), which its people edit. */
describe('roles (an organization’s)', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let seed: Awaited<ReturnType<typeof resetDatabase>>;
  let owner: string;
  let viewer: string;
  let editor: string;
  let other: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  beforeAll(async () => {
    seed = await resetDatabase(prisma);
    app = await createTestApp();
    owner = (await signIn(app, 'admin@example.com')).accessToken;
    viewer = (await signIn(app, 'viewer@example.com')).accessToken;
    other = (await signIn(app, 'other@example.com')).accessToken;
    // Edits roles, holding few keys of their own.
    const editors = await prisma.organizationRole.create({
      data: {
        organizationId: seed.organization.id,
        name: 'Editors',
        permissions: ['roles:view', 'roles:create', 'roles:update', 'members:view'],
      },
    });
    await addPerson(prisma, 'editor@example.com', { roleId: editors.id });
    editor = (await signIn(app, 'editor@example.com')).accessToken;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lists this organization’s roles, the owners’ first with every key', async () => {
    const res = (await http().get(URL).set(bearer(viewer)).expect(200)).body as Page<Role>;
    expect(res.data.map((r) => r.name)).toEqual(['Owner', 'Editors', 'Manager', 'Member']);
    expect(res.data[0]).toMatchObject({ isOwner: true, membersCount: 1 });
    expect(res.data[0]!.permissions).toEqual([...ORGANIZATION_KEYS]);
    expect(res.data.find((r) => r.name === 'Member')).toMatchObject({
      isDefault: true,
      membersCount: 2,
    });
    // Another organization sees its own three, never these.
    const theirs = (await http().get(URL).set(bearer(other, seed.other.id)).expect(200))
      .body as Page<Role>;
    expect(theirs.meta.total).toBe(3);
    await http().get(URL).set(bearer(other)).expect(403);
    await http().get(URL).set(bearer(viewer, null)).expect(400);
    await http().get(URL).expect(401);
  });

  it('serves the role picker and the editor’s catalog, organization keys only', async () => {
    const res = (await http().get(`${URL}/lookup?search=mem`).set(bearer(viewer)).expect(200))
      .body as Page<{ name: string; isOwner: boolean }>;
    expect(res.meta.limit).toBe(15);
    expect(res.data).toEqual([expect.objectContaining({ name: 'Member', isOwner: false })]);
    const catalog = (await http().get(`${URL}/permissions`).set(bearer(viewer)).expect(200))
      .body as { resource: string; keys: string[] }[];
    expect(catalog.flatMap((g) => g.keys).sort()).toEqual([...ORGANIZATION_KEYS].sort());
    // rawasi:feature billing
    expect(catalog.find((g) => g.resource === 'subscriptions')!.keys).toEqual([
      'subscriptions:view',
      'subscriptions:update',
    ]);
    // rawasi:end billing
  });

  it('creates a role, the new default taking over; refuses platform keys and a taken name', async () => {
    await http().post(URL).set(bearer(viewer)).send({ name: 'Sales', permissions: [] }).expect(403);
    const sales = (
      await http()
        .post(URL)
        .set(bearer(owner))
        .send({
          name: ' Sales ',
          permissions: ['teams:view', 'members:view', 'teams:view'],
          isDefault: true,
        })
        .expect(201)
    ).body as Role;
    expect(sales).toMatchObject({
      name: 'Sales',
      permissions: ['members:view', 'teams:view'],
      isDefault: true,
      membersCount: 0,
    });
    expect(
      (
        (await http().get(`${URL}/${seed.roles.member.id}`).set(bearer(owner)).expect(200))
          .body as Role
      ).isDefault,
    ).toBe(false);
    expect(
      code(
        await http()
          .post(URL)
          .set(bearer(owner))
          .send({ name: 'sales', permissions: [] })
          .expect(409),
      ),
    ).toBe('ROLE_NAME_TAKEN');
    const platform = await http()
      .post(URL)
      .set(bearer(owner))
      .send({ name: 'Staff', permissions: ['organizations:view'] })
      .expect(400);
    expect((platform.body as ErrorBody).errors[0]).toMatchObject({
      code: 'ORGANIZATION_ROLE_KEYS_INVALID',
      field: 'permissions',
    });
    // The same name in another organization is its own business.
    await http()
      .post(URL)
      .set(bearer(other, seed.other.id))
      .send({ name: 'Sales', permissions: [] })
      .expect(201);
  });

  it('never lets someone give a role keys they do not hold', async () => {
    expect(
      code(
        await http()
          .post(URL)
          .set(bearer(editor))
          .send({ name: 'Admins', permissions: ['roles:delete'] })
          .expect(403),
      ),
    ).toBe('ORGANIZATION_KEYS_NOT_HELD');
    const mine = (
      await http()
        .post(URL)
        .set(bearer(editor))
        .send({ name: 'Readers', permissions: ['members:view'] })
        .expect(201)
    ).body as Role;
    // Renaming the Manager role keeps its keys: nothing is added, so nothing is refused.
    await http()
      .patch(`${URL}/${seed.roles.manager.id}`)
      .set(bearer(editor))
      .send({ name: 'Managers' })
      .expect(200);
    await http()
      .patch(`${URL}/${mine.id}`)
      .set(bearer(editor))
      .send({ permissions: ['members:view', 'teams:delete'] })
      .expect(403);
  });

  it('changes a role, and its members feel it on their next request', async () => {
    await http().get('/api/v1/teams').set(bearer(viewer)).expect(200);
    await http()
      .patch(`${URL}/${seed.roles.member.id}`)
      .set(bearer(owner))
      .send({ permissions: ['members:view'] })
      .expect(200);
    await http().get('/api/v1/teams').set(bearer(viewer)).expect(403);
    await http()
      .patch(`${URL}/00000000-0000-4000-8000-000000000000`)
      .set(bearer(owner))
      .send({ name: 'X1' })
      .expect(404);
  });

  it('never changes the owners’ role, nor deletes it, the default or a role in use', async () => {
    expect(
      code(
        await http()
          .patch(`${URL}/${seed.roles.owner.id}`)
          .set(bearer(owner))
          .send({ name: 'Boss' })
          .expect(409),
      ),
    ).toBe('ORGANIZATION_ROLE_PROTECTED');
    expect(
      code(await http().delete(`${URL}/${seed.roles.owner.id}`).set(bearer(owner)).expect(409)),
    ).toBe('ORGANIZATION_ROLE_PROTECTED');
    expect(
      code(await http().delete(`${URL}/${seed.roles.member.id}`).set(bearer(owner)).expect(409)),
    ).toBe('ORGANIZATION_ROLE_IN_USE');
    const ops = (
      await http().post(URL).set(bearer(owner)).send({ name: 'Ops', permissions: [] }).expect(201)
    ).body as Role;
    // Another organization cannot see it, change it or delete it.
    await http().delete(`${URL}/${ops.id}`).set(bearer(other, seed.other.id)).expect(404);
    await http().delete(`${URL}/${ops.id}`).set(bearer(owner)).expect(204);
    await http().get(`${URL}/${ops.id}`).set(bearer(owner)).expect(404);
  });
});
