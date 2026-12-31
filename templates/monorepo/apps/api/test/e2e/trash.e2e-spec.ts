import type { INestApplication } from '@nestjs/common';
import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import { EMPTY_TRASH } from '../../src/modules/trash/jobs/empty-trash.job';
import { TRASH, type ITrash } from '../../src/modules/trash/interfaces/trash.interface';
import {
  addPerson,
  bearer,
  createTestApp,
  // rawasi:feature organizations
  OTHER_ORGANIZATION_ID,
  // rawasi:end organizations
  // rawasi:feature cms
  pngOf,
  // rawasi:end cms
  resetDatabase,
  tokenFor,
  // rawasi:feature places|cms
  type ErrorBody,
  // rawasi:end places|cms
} from './harness';

const URL = '/api/v1/platform/trash';
type Item = {
  id: string;
  type: string;
  typeLabel: string;
  entityId: string;
  title: string;
  deletedBy: { id: string } | null;
  editable: boolean;
};
type Listed = { data: Item[]; meta: { total: number } };

/** What is deleted waits 30 days, and comes back as it was with what went with it. */
describe('the trash', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  // rawasi:feature organizations
  let adminId: string;
  // rawasi:end organizations
  const http = () => request(app.getHttpServer());
  // rawasi:feature places|cms
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  // rawasi:end places|cms
  const list = async (url = URL, token = admin) =>
    (await http().get(url).set(bearer(token)).expect(200)).body as Listed;
  const only = async (url = URL) => {
    const { data } = await list(url);
    expect(data).toHaveLength(1);
    return data[0]!;
  };

  beforeAll(async () => {
    await resetDatabase(prisma);
    // rawasi:feature organizations
    adminId = (await prisma.user.findUniqueOrThrow({ where: { email: 'admin@example.com' } })).id;
    // rawasi:end organizations
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('keeps any record of the schema, by what the schema says of it', async () => {
    // A staff role, deleted through the port as a module does: whoever held it is without one.
    const role = await prisma.role.create({
      data: { name: 'Editors', permissions: ['users:view'] },
    });
    await app
      .get<ITrash>(TRASH)
      .remove({ type: 'staff-roles', model: 'Role', id: role.id, title: role.name }, (tx) =>
        tx.role.delete({ where: { id: role.id } }),
      );
    expect(await prisma.role.findUnique({ where: { id: role.id } })).toBeNull();
    const item = await only();
    expect(item).toMatchObject({ type: 'staff-roles', title: 'Editors', entityId: role.id });
    await http().post(`${URL}/${item.id}/restore`).set(bearer(admin)).expect(204);
    // As it was to the second, and the column the database keeps by itself made again.
    expect(await prisma.role.findUnique({ where: { id: role.id } })).toEqual(role);
    expect((await list()).meta.total).toBe(0);
    await http().post(`${URL}/${item.id}/restore`).set(bearer(admin)).expect(404);
  });

  it('keeps nothing when the delete itself is refused', async () => {
    const role = await prisma.role.create({ data: { name: 'Held', permissions: [] } });
    await expect(
      app
        .get<ITrash>(TRASH)
        .remove({ type: 'staff-roles', model: 'Role', id: role.id, title: 'Held' }, () =>
          Promise.reject(new Error('held')),
        ),
    ).rejects.toThrow('held');
    expect((await list()).meta.total).toBe(0);
    expect(await prisma.role.count({ where: { id: role.id } })).toBe(1);
  });

  it('goes for good after 30 days, and when someone says so', async () => {
    const make = (title: string, days: number) =>
      prisma.trashItem.create({
        data: {
          type: 'users',
          entityId: 'x',
          title,
          data: { rows: [], links: [] },
          deletedAt: new Date(Date.now() - days * 86_400_000),
        },
      });
    await make('old', 31);
    await make('recent', 29);
    const jobs = app.get<InlineJobQueue>(JOB_QUEUE);
    await jobs.enqueue(EMPTY_TRASH, {});
    await jobs.drain();
    const left = await only();
    expect(left.title).toBe('recent');
    await http().delete(`${URL}/${left.id}`).set(bearer(admin)).expect(204);
    expect((await list()).meta.total).toBe(0);
  });

  it('shows each person the kinds they may see, and lets them undo what they may delete', async () => {
    const roleOf = (permissions: string[]) =>
      prisma.role.create({ data: { name: permissions.join(), permissions } });
    const seer = await roleOf(['platform-trash:view', 'platform-trash:update', 'users:view']);
    const blind = await roleOf(['platform-trash:view', 'platform-trash:update']);
    await addPerson(prisma, 'seer@example.com', { staffRoleId: seer.id });
    await addPerson(prisma, 'blind@example.com', { staffRoleId: blind.id });
    const sees = await tokenFor(app, prisma, 'seer@example.com');
    const blinded = await tokenFor(app, prisma, 'blind@example.com');
    const { id } = await prisma.trashItem.create({
      data: {
        type: 'users',
        entityId: 'x',
        title: 'someone',
        data: { rows: [], links: [] },
        deletedAt: new Date(),
      },
    });
    expect((await list(URL, sees)).data).toMatchObject([{ id, editable: false }]);
    expect((await http().get(`${URL}/types`).set(bearer(sees)).expect(200)).body).toMatchObject([
      { type: 'users', count: 1 },
    ]);
    await http().post(`${URL}/${id}/restore`).set(bearer(sees)).expect(403);
    expect((await list(URL, blinded)).meta.total).toBe(0);
    await http().post(`${URL}/${id}/restore`).set(bearer(blinded)).expect(404);
    await http().get(URL).expect(401);
    await http().delete(`${URL}/${id}`).set(bearer(admin)).expect(204);
  });
  // rawasi:feature places

  it('says what to restore first, where it cannot be without it', async () => {
    const country = await prisma.country.create({
      data: {
        code: 'XX',
        name: 'دولة',
        nameEn: 'Country',
        nationality: 'جنسية',
        nationalityEn: 'Nationality',
        dialCode: '+999',
      },
    });
    const region = await prisma.region.create({
      data: { code: 'XX-99', countryId: country.id, name: 'منطقة', nameEn: 'Region' },
    });
    const place = await prisma.governorate.create({
      data: { code: 'XX-99-1', regionId: region.id, name: 'محافظة', nameEn: 'Place' },
    });
    const trash = app.get<ITrash>(TRASH);
    const type = 'users';
    await trash.remove({ type, model: 'Governorate', id: place.id, title: place.name }, (tx) =>
      tx.governorate.delete({ where: { id: place.id } }),
    );
    await trash.remove({ type, model: 'Region', id: region.id, title: region.name }, (tx) =>
      tx.region.delete({ where: { id: region.id } }),
    );
    const items = (await list()).data;
    const restore = (title: string) =>
      http()
        .post(`${URL}/${items.find((i) => i.title === title)!.id}/restore`)
        .set(bearer(admin));
    expect(code(await restore('محافظة').expect(409))).toBe('TRASH_PARENT_GONE');
    await restore('منطقة').expect(204);
    await restore('محافظة').expect(204);
    await prisma.governorate.delete({ where: { id: place.id } });
    await prisma.region.delete({ where: { id: region.id } });
    await prisma.country.delete({ where: { id: country.id } });
  });
  // rawasi:end places
  // rawasi:feature organizations

  it('brings a team back with its people, inside its own organization', async () => {
    const TEAMS = '/api/v1/teams';
    const team = (
      await http().post(TEAMS).set(bearer(admin)).send({ name: 'المبيعات' }).expect(201)
    ).body as { id: string; organizationId?: string };
    const membership = await prisma.membership.findFirstOrThrow({
      where: { userId: adminId, organization: { teams: { some: { id: team.id } } } },
    });
    await http()
      .post(`${TEAMS}/${team.id}/members`)
      .set(bearer(admin))
      .send({ membershipId: membership.id })
      .expect(201);
    await http().delete(`${TEAMS}/${team.id}`).set(bearer(admin)).expect(204);
    expect(await prisma.teamMember.count({ where: { teamId: team.id } })).toBe(0);

    // The organization's, not the staff's, nor another organization's.
    expect((await list()).meta.total).toBe(0);
    const theirs = await http()
      .get('/api/v1/trash')
      .set(bearer(admin, OTHER_ORGANIZATION_ID))
      .expect(200);
    expect((theirs.body as Listed).meta.total).toBe(0);
    const item = await only('/api/v1/trash');
    expect(item).toMatchObject({ type: 'teams', title: 'المبيعات', deletedBy: { id: adminId } });
    await http()
      .post(`/api/v1/trash/${item.id}/restore`)
      .set(bearer(admin, OTHER_ORGANIZATION_ID))
      .expect(404);
    await http().post(`/api/v1/trash/${item.id}/restore`).set(bearer(admin)).expect(204);
    expect(await prisma.teamMember.count({ where: { teamId: team.id } })).toBe(1);
  });
  // rawasi:end organizations
  // rawasi:feature cms

  it('brings a page back with its history, where it was shown and its translation', async () => {
    const PAGES = '/api/v1/cms/pages';
    const create = async (body: Record<string, unknown>) =>
      (await http().post(PAGES).set(bearer(admin)).send(body).expect(201)).body as {
        id: string;
        slug: string;
        version: number;
      };
    const page = await create({ title: 'من نحن', slug: 'about' });
    const english = await create({ title: 'About', locale: 'en', translationOfId: page.id });
    await http()
      .patch(`${PAGES}/${page.id}`)
      .set(bearer(admin))
      .send({ title: 'عن الشركة', version: page.version })
      .expect(200);
    const revisions = () => prisma.cmsRevision.count({ where: { kind: 'page', entryId: page.id } });
    const had = await revisions();
    expect(had).toBeGreaterThan(0);
    const before = await prisma.cmsPage.findUniqueOrThrow({ where: { id: page.id } });
    await http().delete(`${PAGES}/${page.id}`).set(bearer(admin)).expect(204);
    expect(await revisions()).toBe(0);

    // Another took its address meanwhile: it says so, and nothing is half back.
    const taker = await create({ title: 'أخرى', slug: 'about' });
    const item = await only();
    const refused = await http().post(`${URL}/${item.id}/restore`).set(bearer(admin)).expect(409);
    expect(code(refused)).toBe('TRASH_TAKEN');
    expect((await list()).meta.total).toBe(1);
    await prisma.cmsPage.delete({ where: { id: taker.id } });

    await http().post(`${URL}/${item.id}/restore`).set(bearer(admin)).expect(204);
    expect(await prisma.cmsPage.findUnique({ where: { id: page.id } })).toEqual(before);
    expect(await revisions()).toBe(had);
    const back = await prisma.cmsPage.findUniqueOrThrow({ where: { id: english.id } });
    expect(back.translationOfId).toBe(page.id);
  });

  it('brings a message back without the page it came from, which went for its part', async () => {
    const make = async (path: string, body: Record<string, unknown>) =>
      (await http().post(`/api/v1/cms/${path}`).set(bearer(admin)).send(body).expect(201)).body as {
        id: string;
      };
    const page = await make('pages', { title: 'ص' });
    const message = await prisma.cmsMessage.create({
      data: { name: 'سارة', email: 's@example.com', body: 'سؤال', pageId: page.id },
    });
    await http().delete(`/api/v1/cms/messages/${message.id}`).set(bearer(admin)).expect(204);
    await http().delete(`/api/v1/cms/pages/${page.id}`).set(bearer(admin)).expect(204);
    // The page it came from is gone: the message comes back without it.
    const kept = (await list(`${URL}?type=cms-messages`)).data[0]!;
    await http().post(`${URL}/${kept.id}/restore`).set(bearer(admin)).expect(204);
    expect(
      (await prisma.cmsMessage.findUniqueOrThrow({ where: { id: message.id } })).pageId,
    ).toBeNull();
    // Then the page: nothing points at it any longer, and nothing else is touched.
    const gone = (await list(`${URL}?type=cms-pages`)).data[0]!;
    await http().post(`${URL}/${gone.id}/restore`).set(bearer(admin)).expect(204);
  });

  it('keeps a picture’s file until it is gone for good', async () => {
    const media = (
      await http()
        .post('/api/v1/cms/media')
        .set(bearer(admin))
        .attach('file', pngOf(4, 4), 'a.png')
        .expect(201)
    ).body as { id: string; url: string };
    const path = new globalThis.URL(media.url).pathname;
    await http().get(path).expect(200);
    await http().delete(`/api/v1/cms/media/${media.id}`).set(bearer(admin)).expect(204);
    await http().get(path).expect(404);
    const { id } = (await list(`${URL}?type=cms-media`)).data[0]!;
    await http().post(`${URL}/${id}/restore`).set(bearer(admin)).expect(204);
    await http().get(path).expect(200);
    await http().delete(`/api/v1/cms/media/${media.id}`).set(bearer(admin)).expect(204);
    const again = (await list(`${URL}?type=cms-media`)).data[0]!;
    await http().delete(`${URL}/${again.id}`).set(bearer(admin)).expect(204);
    expect((await list(`${URL}?type=cms-media`)).meta.total).toBe(0);
  });
  // rawasi:end cms
});
