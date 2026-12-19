import type { INestApplication } from '@nestjs/common';
import { Notifier } from '@rawasi/notify';
// rawasi:feature billing
import type { LogSender } from '@rawasi/notify';
// rawasi:end billing
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
// rawasi:feature billing
import { PUSH_SENDER } from '../../src/notify/notify.module';
// rawasi:end billing
import { TEMPLATES } from '../../src/notify/templates';
import { bearer, createTestApp, resetDatabase, signIn, type ErrorBody } from './harness';

type Notification = { id: string; title: string; link: string | null; readAt: string | null };
type Page<T> = { data: T[]; meta: { total: number } };
const URL = '/api/v1/notifications';

/** The bell, the notifications people choose, and the log of what was sent. */
describe('notifications', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let other: string;
  let adminId: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  beforeAll(async () => {
    const seed = await resetDatabase(prisma);
    adminId = seed.users.admin.id;
    app = await createTestApp();
    admin = (await signIn(app, 'admin@example.com')).accessToken;
    viewer = (await signIn(app, 'viewer@example.com')).accessToken;
    other = (await signIn(app, 'other@example.com')).accessToken;
    for (const n of [1, 2, 3])
      await prisma.notification.create({
        data: {
          userId: adminId,
          templateKey: 'test.note',
          title: `إشعار ${n}`,
          body: 'نص',
          link: '/roles',
          createdAt: new Date(Date.UTC(2026, 0, n)),
        },
      });
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('shows a person their own, newest first, and how many are unread', async () => {
    const page = (await http().get(URL).set(bearer(admin)).expect(200)).body as Page<Notification>;
    expect(page.data.map((n) => n.title)).toEqual(['إشعار 3', 'إشعار 2', 'إشعار 1']);
    expect((await http().get(`${URL}/unread`).set(bearer(admin)).expect(200)).body).toEqual({
      count: 3,
    });
    const theirs = (await http().get(URL).set(bearer(other)).expect(200))
      .body as Page<Notification>;
    expect(theirs.meta.total).toBe(0);
    await http().get(URL).expect(401);
  });

  it('marks one read, then all; another person’s ids change nothing', async () => {
    const [newest] = ((await http().get(URL).set(bearer(admin))).body as Page<Notification>).data;
    expect(
      (
        await http()
          .post(`${URL}/read`)
          .set(bearer(other))
          .send({ ids: [newest!.id] })
          .expect(200)
      ).body,
    ).toEqual({ count: 0 });
    await http()
      .post(`${URL}/read`)
      .set(bearer(admin))
      .send({ ids: [newest!.id] })
      .expect(200);
    const unread = (await http().get(URL).query({ unread: true }).set(bearer(admin)).expect(200))
      .body as Page<Notification>;
    expect(unread.meta.total).toBe(2);
    expect((await http().post(`${URL}/read`).set(bearer(admin)).send({}).expect(200)).body).toEqual(
      { count: 2 },
    );
  });

  it('never lets what always goes out be turned off', async () => {
    const res = await http()
      .put(`${URL}/preferences`)
      .set(bearer(admin))
      .send({ templateKey: TEMPLATES.resetCode.key, channel: 'email', enabled: false })
      .expect(400);
    expect(code(res)).toBe('NOTIFICATION_NOT_OPTIONAL');
  });

  it('keeps a person’s phones for their pushes, and forgets one on sign-out', async () => {
    const token = 'ExponentPushToken[abcdefghijklmnop]';
    await http()
      .post(`${URL}/devices`)
      .set(bearer(admin))
      .send({ token: 'not-a-token' })
      .expect(400);
    await http()
      .post(`${URL}/devices`)
      .set(bearer(admin))
      .send({ token, platform: 'ios' })
      .expect(204);
    expect(await prisma.pushDevice.findMany()).toMatchObject([{ token, userId: adminId }]);
    // Another person's sign-out never takes it from them.
    await http().post(`${URL}/devices/forget`).set(bearer(other)).send({ token }).expect(204);
    expect(await prisma.pushDevice.count()).toBe(1);
    await http().post(`${URL}/devices/forget`).set(bearer(admin)).send({ token }).expect(204);
    expect(await prisma.pushDevice.count()).toBe(0);
  });

  // rawasi:feature billing
  it('pushes an in-app notification to the person’s phones', async () => {
    const token = 'ExponentPushToken[phone-of-the-admin]';
    await http().post(`${URL}/devices`).set(bearer(admin)).send({ token }).expect(204);
    const push = app.get<LogSender>(PUSH_SENDER);
    await app.get(Notifier).notify({
      templateKey: TEMPLATES.invoiceDue.key,
      recipient: { userId: adminId, locale: 'ar' },
      vars: { app: 'App', organization: 'Test Org', amount: '149', link: 'https://x' },
      channels: ['in_app'],
    });
    expect(push.sent.at(-1)).toMatchObject({
      tokens: [token],
      data: { link: '/subscription' },
    });
    await http().post(`${URL}/devices/forget`).set(bearer(admin)).send({ token }).expect(204);
  });

  it('keeps a notification a person turned off from reaching them there', async () => {
    const prefs = (
      await http()
        .put(`${URL}/preferences`)
        .set(bearer(admin))
        .send({ templateKey: TEMPLATES.invoiceDue.key, channel: 'in_app', enabled: false })
        .expect(200)
    ).body as { key: string; channels: { channel: string; enabled: boolean }[] }[];
    expect(prefs.find((p) => p.key === TEMPLATES.invoiceDue.key)?.channels).toEqual([
      { channel: 'email', enabled: true },
      { channel: 'in_app', enabled: false },
    ]);
    const sent = await app.get(Notifier).notify({
      templateKey: TEMPLATES.invoiceDue.key,
      recipient: { userId: adminId, email: 'admin@example.com', locale: 'ar' },
      vars: { app: 'App', organization: 'Test Org', amount: '149', link: 'https://x' },
    });
    expect(sent.map((s) => [s.channel, s.status, s.reason])).toEqual([
      ['email', 'sent', undefined],
      ['in_app', 'skipped', 'opted_out'],
    ]);
    await http()
      .put(`${URL}/preferences`)
      .set(bearer(admin))
      .send({ templateKey: TEMPLATES.invoiceDue.key, channel: 'in_app', enabled: true })
      .expect(200);
    await app.get(Notifier).notify({
      templateKey: TEMPLATES.invoiceDue.key,
      recipient: { userId: adminId, locale: 'ar' },
      vars: { app: 'App', organization: 'Test Org', amount: '149', link: 'https://x' },
      channels: ['in_app'],
    });
    const [latest] = ((await http().get(URL).set(bearer(admin))).body as Page<Notification>).data;
    expect(latest).toMatchObject({ link: '/subscription', readAt: null });
    expect(latest!.title).toContain('Test Org');
  });
  // rawasi:end billing

  it('logs every attempt with the address masked, for the staff only', async () => {
    await app.get(Notifier).notify({
      templateKey: TEMPLATES.resetCode.key,
      recipient: { email: 'someone@example.com', locale: 'ar' },
      vars: { code: '123456' },
      channels: ['email'],
    });
    const log = (
      await http()
        .get(`${URL}/deliveries`)
        .query({ templateKey: TEMPLATES.resetCode.key })
        .set(bearer(viewer))
        .expect(200)
    ).body as Page<{ recipient: string; status: string }>;
    expect(log.data[0]).toMatchObject({ status: 'sent' });
    expect(log.data[0]!.recipient).not.toContain('someone@example.com');
    expect(JSON.stringify(log)).not.toContain('123456');
    await http().get(`${URL}/deliveries`).set(bearer(other)).expect(403);
  });

  it('logs what each SMS costs: an Arabic one is 70 characters a message', async () => {
    await app.get(Notifier).notify({
      templateKey: TEMPLATES.resetCode.key,
      recipient: { phone: '+966551234567', locale: 'ar' },
      vars: { code: '123456' },
      channels: ['sms'],
    });
    const log = (
      await http()
        .get(`${URL}/deliveries`)
        .query({ channel: 'sms' })
        .set(bearer(viewer))
        .expect(200)
    ).body as Page<{ status: string; segments: number | null }>;
    expect(log.data[0]).toMatchObject({ status: 'sent', segments: 1 });
  });
});
