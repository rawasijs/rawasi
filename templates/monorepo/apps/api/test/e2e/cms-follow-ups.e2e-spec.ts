import type { INestApplication } from '@nestjs/common';
import { addCivilDays, businessToday } from '@rawasi/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import {
  FOLLOW_UPS,
  type IFollowUps,
} from '../../src/modules/follow-ups/interfaces/follow-ups.interface';
import { FollowUpsDueHandler } from '../../src/modules/follow-ups/jobs/follow-ups-due.handler';
import { dayAt } from '../../src/modules/follow-ups/state';
import {
  addPerson,
  bearer,
  createTestApp,
  resetDatabase,
  sent,
  tokenFor,
  type ErrorBody,
} from './harness';

const URL = '/api/v1/follow-ups';
const KIND = 'cms-messages';
const NOBODY = '00000000-0000-4000-8000-000000000000';

interface FollowUp {
  entityId: string;
  subject: { name: string; about: string | null; phone: string | null } | null;
  assignee: { id: string; name: string } | null;
  dueOn: string | null;
  isLate: boolean;
  doneAt: string | null;
}
interface Page<T> {
  data: T[];
  meta: { total: number };
}

/** The site's messages are the first records the team goes back to. */
describe('Follow-ups of the site’s messages', () => {
  const prisma = new PrismaClient();
  const today = businessToday(new Date());
  const day = (ahead: number) => addCivilDays(today, ahead);
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  /** Two who follow messages up, and one who may not open them. */
  let huda: { id: string; token: string };
  let reem: { id: string; token: string };
  let outsider: { id: string; token: string };
  const server = () => request(app.getHttpServer());

  const read = async <T>(path: string, token = admin) =>
    (
      await server()
        .get(URL + path)
        .set(bearer(token))
        .expect(200)
    ).body as T;
  const list = async (query: string, token = admin) =>
    (await read<Page<FollowUp>>(`?${query}`, token)).data;
  const names = async (query: string, token = admin) =>
    (await list(query, token)).map((f) => f.subject?.name);
  const change = (id: string, body: object, token = admin) =>
    server().patch(`${URL}/${KIND}/${id}`).set(bearer(token)).send(body);
  const story = async (id: string) =>
    (await read<Page<{ kind: string; author: { name: string } | null }>>(`/${KIND}/${id}/entries`))
      .data;

  /** A message as the site's form leaves it, with no limit on how many a minute. */
  const message = async (name: string, more: object = {}) => {
    const { id } = await prisma.cmsMessage.create({
      data: { name, email: 'someone@example.com', body: 'أود معرفة الأسعار', ...more },
    });
    await app.get<IFollowUps>(FOLLOW_UPS, { strict: false }).opened(KIND, id);
    return id;
  };
  const dueOn = (id: string, dueOn: string) =>
    prisma.followUp.update({ where: { messageId: id }, data: { dueOn: dayAt(dueOn) } });

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(prisma);
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    const keys = ['follow-ups:view', 'follow-ups:update'];
    const support = await prisma.role.create({
      data: { name: 'Support', permissions: [...keys, `${KIND}:view`] },
    });
    const outside = await prisma.role.create({ data: { name: 'Outside', permissions: keys } });
    const person = async (email: string, staffRoleId: string) => {
      const { id } = await addPerson(prisma, email, { staffRoleId });
      return { id, token: await tokenFor(app, prisma, email) };
    };
    huda = await person('huda@example.com', support.id);
    reem = await person('reem@example.com', support.id);
    outsider = await person('outsider@example.com', outside.id);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('waits for the team from the moment it is sent', async () => {
    const sentIn = await server()
      .post('/api/v1/site/messages')
      .send({ name: 'سارة', mobile: '0551234567', body: 'أرغب في زيارة المعرض' })
      .expect(202);
    const { id } = sentIn.body as { id: string };
    expect(await list('status=unplanned')).toEqual([
      {
        ...{ entityType: KIND, entityId: id, page: `/cms/messages/${id}` },
        subject: {
          ...{ name: 'سارة', about: 'أرغب في زيارة المعرض', phone: '+966551234567', email: null },
        },
        ...{ assignee: null, dueOn: null, isLate: false, doneAt: null },
        openedAt: expect.any(String) as string,
      },
    ]);
    const nobodys = await read('/counts?assignee=none');
    expect(nobodys).toEqual({ now: 0, late: 0, coming: 0, unplanned: 1 });
    // Beside the message itself, too.
    const beside = await server().get('/api/v1/cms/messages').set(bearer(viewer)).expect(200);
    expect((beside.body as Page<object>).data[0]).toMatchObject({
      followUp: { assignee: null, dueOn: null, isLate: false, doneAt: null },
    });
    await server().delete(`/api/v1/cms/messages/${id}`).set(bearer(admin)).expect(204);
    // Deleted with what was planned for it.
    expect(await prisma.followUp.count()).toBe(0);
    await server().get(`${URL}/${KIND}/${id}`).set(bearer(admin)).expect(404);
  });

  it('is given to someone with its day: they are told, and the story says so', async () => {
    const id = await message('نورة');
    const given = await change(id, { assigneeId: huda.id, dueOn: day(2) }).expect(200);
    expect(given.body).toMatchObject({
      assignee: { id: huda.id, name: 'huda', isActive: true },
      ...{ dueOn: day(2), isLate: false, doneAt: null },
    });
    expect(await names('status=coming&assignee=me', huda.token)).toEqual(['نورة']);
    expect(await names('status=coming&assignee=me', reem.token)).toEqual([]);
    expect(await names(`status=coming&assignee=${huda.id}`, reem.token)).toEqual(['نورة']);

    const { emails } = await sent(app);
    expect(emails.at(-1)).toMatchObject({ to: 'huda@example.com', subject: 'متابعة لك: نورة' });
    expect(emails.at(-1)!.text).toContain(`/cms/messages/${id}`);
    // rawasi:feature notifications
    expect(await prisma.notification.findMany({ where: { userId: huda.id } })).toMatchObject([
      { title: 'متابعة لك: نورة', body: 'أود معرفة الأسعار', link: `/cms/messages/${id}` },
    ]);
    // rawasi:end notifications
    const told = emails.length;
    // Taken by someone themselves: they know.
    await change(id, { assigneeId: reem.id }, reem.token).expect(200);
    expect((await sent(app)).emails).toHaveLength(told);

    await change(id, { done: true }, reem.token).expect(200);
    await change(id, { done: true }, reem.token).expect(200);
    expect((await story(id)).map((e) => `${e.kind} ${e.author?.name}`)).toEqual([
      ...['done reem', 'assigned reem', 'planned admin', 'assigned admin'],
    ]);
    // rawasi:feature audit
    const log = await prisma.auditLog.findMany({ where: { entityId: id }, orderBy: { at: 'asc' } });
    expect(log).toHaveLength(3);
    expect(log[1]).toMatchObject({
      ...{ entityType: KIND, action: 'updated', actorId: reem.id },
      changes: [{ field: 'assignee', from: 'huda', to: 'reem' }],
    });
    // rawasi:end audit

    // Finished with by mistake: given a day, it waits again.
    const again = await change(id, { dueOn: today }, reem.token).expect(200);
    expect(again.body).toMatchObject({ dueOn: today, doneAt: null });
    await server().delete(`/api/v1/cms/messages/${id}`).set(bearer(admin)).expect(204);
    expect(await prisma.followUpEntry.count()).toBe(0);
  });

  it('is found in the order it waits, by name in either language and by mobile', async () => {
    const [late, now, soon, later, free, closed] = [
      await message('خالد العتيبي', { mobile: '+966559998877', subject: 'عرض الشتاء' }),
      await message('منى'),
      await message('ليلى'),
      await message('فهد'),
      await message('عمر'),
      await message('ماجد'),
    ];
    await dueOn(late, day(-3));
    await dueOn(now, today);
    await dueOn(later, day(9));
    await dueOn(soon, day(1));
    await change(late, { assigneeId: huda.id }).expect(200);
    await change(closed, { done: true }).expect(200);

    expect(await names('')).toEqual(['خالد العتيبي', 'منى']);
    expect((await list('')).map((f) => f.isLate)).toEqual([true, false]);
    expect(await names('status=coming')).toEqual(['ليلى', 'فهد']);
    expect(await names('status=unplanned')).toEqual(['عمر']);
    expect(await names('status=done')).toEqual(['ماجد']);
    expect(await read('/counts')).toEqual({ now: 2, late: 1, coming: 2, unplanned: 1 });
    expect(await read('/counts?assignee=me', huda.token)).toEqual({
      ...{ now: 1, late: 1, coming: 0, unplanned: 0 },
    });
    expect(await names('assignee=none')).toEqual(['منى']);

    expect(await names('search=khalid')).toEqual(['خالد العتيبي']);
    expect(await names(`search=${encodeURIComponent('عرض الشتا')}`)).toEqual(['خالد العتيبي']);
    expect(await names('search=0559998')).toEqual(['خالد العتيبي']);
    expect(await names('search=nobody')).toEqual([]);
    // Whatever each waits for, the newest first: where a search looks for someone.
    expect((await names('status=any')).slice(0, 2)).toEqual(['ماجد', 'عمر']);
    expect(await names(`status=any&search=${encodeURIComponent('ليلي')}`)).toEqual(['ليلى']);
    const second = await read<Page<FollowUp>>('?limit=1&page=2');
    expect(second.data.map((f) => f.entityId)).toEqual([now]);
    expect(second.meta.total).toBe(2);
    expect((await list('status=unplanned'))[0]!.entityId).toBe(free);
  });

  it('refuses a day gone by, someone who may not open it, and a message that is not there', async () => {
    const id = await message('سلمى');
    const refused = async (body: object) =>
      ((await change(id, body).expect(400)).body as ErrorBody).errors[0];
    expect(await refused({ dueOn: day(-1) })).toMatchObject({ field: 'dueOn' });
    for (const assigneeId of [outsider.id, NOBODY])
      expect(await refused({ assigneeId })).toMatchObject({ field: 'assigneeId' });
    await change(NOBODY, { done: true }).expect(404);
    expect(await story(id)).toEqual([]);
    const options = await read<Page<{ label: string }>>(`/assignees?entityType=${KIND}`);
    expect(options.data.map((p) => p.label).sort()).toEqual(['admin', 'huda', 'reem']);
  });

  it('shows nothing of the messages to who may not open them', async () => {
    const id = await message('جود');
    expect(await list('status=unplanned', outsider.token)).toEqual([]);
    expect(await read('/counts', outsider.token)).toEqual({
      ...{ now: 0, late: 0, coming: 0, unplanned: 0 },
    });
    await server().get(`${URL}/${KIND}/${id}`).set(bearer(outsider.token)).expect(403);
    await change(id, { assigneeId: outsider.id }, outsider.token).expect(403);
    await server()
      .post(`${URL}/${KIND}/${id}/notes`)
      .set(bearer(outsider.token))
      .send({ body: 'x' })
      .expect(403);
    // Seen, but not changed, by who may only look.
    await server().get(`${URL}/${KIND}/${id}`).set(bearer(viewer)).expect(200);
    await change(id, { done: true }, viewer).expect(403);
  });

  it('keeps the team’s notes, each its writer’s to delete', async () => {
    const id = await message('راكان');
    const notes = `${URL}/${KIND}/${id}/notes`;
    const write = async (body: string, token: string) =>
      (await server().post(notes).set(bearer(token)).send({ body }).expect(201)).body as {
        id: string;
        kind: string;
      };
    const first = await write('اتصلت به ولم يرد', huda.token);
    const second = await write('يفضّل المساء', reem.token);
    expect(first).toMatchObject({
      kind: 'note',
      body: 'اتصلت به ولم يرد',
      author: { name: 'huda' },
    });
    expect((await story(id)).map((e) => (e as { body?: string }).body)).toEqual([
      ...['يفضّل المساء', 'اتصلت به ولم يرد'],
    ]);
    const remove = (noteId: string, token: string) =>
      server().delete(`${notes}/${noteId}`).set(bearer(token));
    await remove(first.id, reem.token).expect(403);
    await remove(first.id, huda.token).expect(204);
    await remove(first.id, huda.token).expect(404);
    // An administrator may delete anyone's.
    await remove(second.id, admin).expect(204);
    expect(await story(id)).toEqual([]);
    // What was decided is not a note.
    await change(id, { done: true }).expect(200);
    const done = (await story(id))[0] as unknown as { id: string };
    await remove(done.id, admin).expect(404);
  });

  it('tells each person every morning how many wait for them', async () => {
    await prisma.cmsMessage.deleteMany();
    await prisma.followUp.deleteMany();
    const give = async (name: string, assigneeId: string, on: string) => {
      const id = await message(name);
      await prisma.followUp.update({
        where: { messageId: id },
        data: { assigneeId, dueOn: dayAt(on) },
      });
    };
    await give('أحمد', huda.id, day(-4));
    await give('أحمد', huda.id, day(-1));
    await give('أحمد', huda.id, today);
    await give('أحمد', huda.id, day(1));
    await give('أحمد', reem.id, day(1));
    // Theirs once: they may not open messages any more.
    await give('أحمد', outsider.id, today);
    const told = (await sent(app)).emails.length;
    await app.get(FollowUpsDueHandler, { strict: false }).handle();
    const emails = (await sent(app)).emails.slice(told);
    expect(emails.map((e) => [e.to, e.subject])).toEqual([
      ['huda@example.com', 'متابعاتك اليوم: 3'],
    ]);
    expect(emails[0]!.text).toContain('المتأخر منها: 2');

    // Whoever left: theirs are nobody's until someone takes them, and nobody is told.
    await prisma.user.update({ where: { id: huda.id }, data: { isActive: false } });
    expect(await read('/counts?assignee=none')).toEqual({
      ...{ now: 3, late: 2, coming: 1, unplanned: 0 },
    });
    expect((await list('assignee=none'))[0]!.assignee).toMatchObject({ isActive: false });
    await app.get(FollowUpsDueHandler, { strict: false }).handle();
    expect((await sent(app)).emails).toHaveLength(told + 1);
  });
});
