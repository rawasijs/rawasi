import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addPerson, bearer, createTestApp, resetDatabase, signIn } from './harness';

type Entry = {
  entityType: string;
  entityLabel: string;
  entityId: string;
  action: string;
  changes: { field: string; from?: unknown; to?: unknown }[];
  snapshot: Record<string, unknown> | null;
  actorName: string | null;
};
type Page<T> = { data: T[]; meta: { total: number } };
const URL = '/api/v1/audit';

/** The activity log: what the services record, read by the people who may. */
describe('audit (the activity log)', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let owner: string;
  let other: string;
  let blind: string;
  let roleId: string;
  let otherOrganization: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const seed = await resetDatabase(prisma);
    otherOrganization = seed.other.id;
    app = await createTestApp();
    owner = (await signIn(app, 'admin@example.com')).accessToken;
    other = (await signIn(app, 'other@example.com')).accessToken;
    // A person whose role holds no audit:view.
    const noLog = await prisma.organizationRole.create({
      data: { organizationId: seed.organization.id, name: 'No log', permissions: ['roles:view'] },
    });
    await addPerson(prisma, 'blind@example.com', { roleId: noLog.id });
    blind = (await signIn(app, 'blind@example.com')).accessToken;

    const made = await http()
      .post('/api/v1/roles')
      .set(bearer(owner))
      .send({ name: 'Sales', permissions: ['members:view'] })
      .expect(201);
    roleId = (made.body as { id: string }).id;
    await http()
      .patch(`/api/v1/roles/${roleId}`)
      .set(bearer(owner))
      .send({ name: 'Sales team' })
      .expect(200);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lists the changes newest first, with who made them and what changed', async () => {
    const page = (await http().get(URL).set(bearer(owner)).expect(200)).body as Page<Entry>;
    const mine = page.data.filter((e) => e.entityId === roleId);
    expect(mine.map((e) => e.action)).toEqual(['updated', 'created']);
    expect(mine[0]).toMatchObject({
      entityType: 'roles',
      entityLabel: 'الأدوار والصلاحيات',
      actorName: expect.any(String) as unknown,
      changes: [{ field: 'name', from: 'Sales', to: 'Sales team' }],
    });
    expect(mine[1]!.snapshot).toMatchObject({ name: 'Sales', permissions: ['members:view'] });
  });

  it('filters by record, kind of record and action, and lists the kinds', async () => {
    const page = (
      await http()
        .get(URL)
        .query({ entityType: 'roles', entityId: roleId, action: 'updated' })
        .set(bearer(owner))
        .expect(200)
    ).body as Page<Entry>;
    expect(page.meta.total).toBe(1);
    // The filter's list: named, searched here in Arabic, a page at a time.
    type Kinds = Page<{ id: string; label: string }>;
    const kinds = async (query = '') =>
      (await http().get(`${URL}/entity-types${query}`).set(bearer(owner)).expect(200))
        .body as Kinds;
    expect((await kinds()).data).toContainEqual({ id: 'roles', label: 'الأدوار والصلاحيات' });
    const found = await kinds(`?search=${encodeURIComponent('ادوار')}`);
    expect(found.data.map((k) => k.id)).toEqual(['roles']);
    expect((await kinds('?search=nothing-like-it')).meta.total).toBe(0);
    await http().get(URL).query({ action: 'renamed' }).set(bearer(owner)).expect(400);
  });

  it('shows each organization its own log only', async () => {
    const page = (await http().get(URL).set(bearer(other, otherOrganization)).expect(200))
      .body as Page<Entry>;
    expect(page.data.some((e) => e.entityId === roleId)).toBe(false);
    // Nor in this organization's log, as the other organization's owner.
    await http().get(URL).set(bearer(other)).expect(403);
  });

  it('needs a sign-in, and audit:view', async () => {
    await http().get(URL).expect(401);
    await http().get(URL).set(bearer(blind)).expect(403);
  });
});
