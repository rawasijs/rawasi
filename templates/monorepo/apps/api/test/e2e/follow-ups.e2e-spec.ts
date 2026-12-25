import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import { bearer, createTestApp, resetDatabase, tokenFor, type ErrorBody } from './harness';

const URL = '/api/v1/follow-ups';
const NOBODY = '00000000-0000-4000-8000-000000000000';

/** What holds whatever records the project follows; the site's messages: `cms-follow-ups`. */
describe('Follow-ups', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let other: string;
  const server = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(prisma);
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    other = await tokenFor(app, prisma, 'other@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('starts with nothing to go back to', async () => {
    const list = await server().get(URL).set(bearer(admin)).expect(200);
    expect(list.body).toEqual({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    const counts = await server().get(`${URL}/counts?assignee=me`).set(bearer(admin)).expect(200);
    expect(counts.body).toEqual({ now: 0, late: 0, coming: 0, unplanned: 0 });
  });

  it('is read by who may see it, and changed by who may change it', async () => {
    const record = `${URL}/no-such-kind/${NOBODY}`;
    for (const path of [URL, `${URL}/counts`, `${URL}/assignees`, record, `${record}/entries`]) {
      await server().get(path).expect(401);
      await server().get(path).set(bearer(other)).expect(403);
    }
    await server().get(URL).set(bearer(viewer)).expect(200);
    await server().patch(record).set(bearer(viewer)).send({ done: true }).expect(403);
    await server().post(`${record}/notes`).set(bearer(viewer)).send({ body: 'x' }).expect(403);
    await server().delete(`${record}/notes/${NOBODY}`).set(bearer(viewer)).expect(403);
  });

  it('knows no record of a kind nobody described', async () => {
    const record = `${URL}/no-such-kind/${NOBODY}`;
    await server().get(record).set(bearer(admin)).expect(404);
    await server().get(`${record}/entries`).set(bearer(admin)).expect(404);
    await server().patch(record).set(bearer(admin)).send({ done: true }).expect(404);
    await server().post(`${record}/notes`).set(bearer(admin)).send({ body: 'x' }).expect(404);
    await server().delete(`${record}/notes/${NOBODY}`).set(bearer(admin)).expect(404);
  });

  it('refuses what it does not understand', async () => {
    for (const query of ['status=late', 'assignee=someone', 'limit=1000', 'kind=x'])
      await server().get(`${URL}?${query}`).set(bearer(admin)).expect(400);
    const record = `${URL}/no-such-kind/${NOBODY}`;
    for (const body of [
      { assigneeId: 'me' },
      { dueOn: '15/01/2027' },
      { dueOn: '2027-02-30' },
      { done: 'yes' },
      { note: 'x' },
    ]) {
      const refused = await server().patch(record).set(bearer(admin)).send(body).expect(400);
      expect((refused.body as ErrorBody).errors[0]!.field).toBe(Object.keys(body)[0]);
    }
    for (const body of [{}, { body: '   ' }, { body: 'x'.repeat(4001) }])
      await server().post(`${record}/notes`).set(bearer(admin)).send(body).expect(400);
    await server().get(`${URL}/no-such-kind/12`).set(bearer(admin)).expect(400);
  });

  it('offers the people on the staff who follow up, found in either language', async () => {
    type Page = { data: { id: string; label: string }[]; meta: { total: number } };
    const pick = async (query: string) =>
      (await server().get(`${URL}/assignees?${query}`).set(bearer(viewer)).expect(200))
        .body as Page;
    const role = await prisma.role.create({
      data: { name: 'Support', permissions: ['follow-ups:view', 'follow-ups:update'] },
    });
    const user = (name: string, over: object = {}) =>
      prisma.user.create({
        data: {
          ...{ name, email: `${name.length}-${Math.abs(name.charCodeAt(0))}@example.com` },
          ...{ passwordHash: 'x', roleId: role.id },
          ...over,
        },
      });
    const khalid = await user('خالد العتيبي');
    const gone = await user('ماجد', { isActive: false });
    // The administrator, and who holds both keys: not the viewer, who could not finish with one.
    const all = await pick('');
    expect(all.data.map((p) => p.id)).toContain(khalid.id);
    expect(all.data.map((p) => p.id)).not.toContain(gone.id);
    expect(all.meta.total).toBe(2);
    expect((await pick('search=khalid')).data).toEqual([{ id: khalid.id, label: khalid.name }]);
    // Whoever left is still named on what was theirs.
    const named = await pick(`includeIds=${gone.id}&search=khalid`);
    expect(named.data.map((p) => p.id)).toEqual([gone.id, khalid.id]);
    // Only those who may open its records.
    expect((await pick('entityType=no-such-kind')).data.map((p) => p.id)).not.toContain(khalid.id);
  });
});
