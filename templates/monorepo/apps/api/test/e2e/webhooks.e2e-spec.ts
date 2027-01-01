import type { INestApplication } from '@nestjs/common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { UrlNotAllowedError } from '@rawasi/server';
import {
  PAUSE_AFTER_CONSECUTIVE_FAILURES,
  verifySignature,
  type SendInput,
  type SendResult,
} from '@rawasi/webhooks';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SCOPE } from '../../src/common/access';
import { PrismaClient } from '../../src/generated/prisma';
import { WEBHOOKS, type IWebhooks } from '../../src/modules/webhooks/interfaces/webhooks.interface';
import {
  WEBHOOKS_SERVICE,
  type IWebhooksService,
} from '../../src/modules/webhooks/interfaces/webhooks.service.interface';
import { SEND_WEBHOOK, TIDY_WEBHOOKS } from '../../src/modules/webhooks/jobs/webhooks.jobs';
import { WebhookSender } from '../../src/modules/webhooks/webhook-sender';
import {
  bearer,
  createTestApp,
  // rawasi:feature organizations
  OTHER_ORGANIZATION_ID,
  TEST_ORGANIZATION_ID,
  // rawasi:end organizations
  resetDatabase,
  sent,
  tokenFor,
  type ErrorBody,
} from './harness';

const URL = '/api/v1/webhooks';
const HOUR = 3_600_000;
interface Hook {
  id: string;
  secret: string;
  isActive: boolean;
  pausedAt: string | null;
  events: string[];
}
interface Delivery {
  id: string;
  event: string;
  status: string;
  attempts: number;
  problem: string | null;
}

/** The other system: it keeps what it was sent, and answers as it is told to. */
class OtherSystem {
  got: SendInput[] = [];
  answer: SendResult = { ok: true, status: 200, durationMs: 5 };
  check(url: string): Promise<void> {
    return url.startsWith('https://')
      ? Promise.resolve()
      : Promise.reject(new UrlNotAllowedError(url, 'protocol'));
  }
  send(input: SendInput): Promise<SendResult> {
    this.got.push(input);
    return Promise.resolve(this.answer);
  }
}
const down: SendResult = { ok: false, status: 500, durationMs: 5, error: 'http_500' };

/** Other systems told of what happens: signed, each thing once, and tried again. */
describe('webhooks', () => {
  const prisma = new PrismaClient();
  const system = new OtherSystem();
  let app: INestApplication<App>;
  let admin: string;
  let webhooks: IWebhooks;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!;
  const scope = [
    // rawasi:feature organizations
    TEST_ORGANIZATION_ID,
    // rawasi:end organizations
    DEFAULT_SCOPE,
  ][0]!;
  const add = async (more: object = {}) =>
    (
      await http()
        .post(URL)
        .set(bearer(admin))
        .send({
          ...{ name: 'نظام المحاسبة', url: 'https://other.test/hook' },
          ...{ events: ['webhooks.created', 'webhooks.updated'], ...more },
        })
        .expect(201)
    ).body as Hook;
  const get = async (id: string) =>
    (await http().get(`${URL}/${id}`).set(bearer(admin)).expect(200)).body as Hook;
  const deliveries = async (id: string) =>
    (
      (await http().get(`${URL}/${id}/deliveries`).set(bearer(admin)).expect(200)).body as {
        data: Delivery[];
      }
    ).data;
  const happened = async (action: string, id: string, once?: string) => {
    await webhooks.happened('webhooks', action, { scopeId: scope, data: { id }, once });
    await sent(app);
  };
  /** Its next try is due now. */
  const due = async (id: string) => {
    await prisma.webhookDelivery.update({ where: { id }, data: { nextAttemptAt: new Date(0) } });
    await app.get<JobQueue>(JOB_QUEUE).enqueue(SEND_WEBHOOK, { deliveryId: id });
    await sent(app);
  };

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp((b) => b.overrideProvider(WebhookSender).useValue(system));
    admin = await tokenFor(app, prisma, 'admin@example.com');
    webhooks = app.get<IWebhooks>(WEBHOOKS);
    // A resource whose records the administrator may see.
    webhooks.kind('webhooks');
  });
  beforeEach(async () => {
    await prisma.webhookEndpoint.deleteMany();
    system.got = [];
    system.answer = { ok: true, status: 200, durationMs: 5 };
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('offers what happens to the records its person may see, and refuses the rest', async () => {
    const res = await http()
      .get(`${URL}/events`)
      .set(bearer(admin))
      .set('accept-language', 'ar')
      .expect(200);
    const kinds = res.body as { resource: string; label: string; events: { name: string }[] }[];
    const its = kinds.find((k) => k.resource === 'webhooks')!;
    expect(its.events.map((e) => e.name)).toEqual([
      ...['webhooks.created', 'webhooks.updated', 'webhooks.deleted'],
    ]);
    expect(its.label).toMatch(/[ء-ي]/);
    const send = (body: object) => http().post(URL).set(bearer(admin)).send(body);
    const good = { name: 'x', url: 'https://other.test', events: ['webhooks.created'] };
    expect(code(await send({ ...good, events: ['webhooks.nothing'] })).field).toBe('events');
    expect(code(await send({ ...good, url: 'http://127.0.0.1/x' }))).toMatchObject({
      ...{ field: 'url', code: 'WEBHOOK_URL_REFUSED' },
    });
    await http().get(URL).expect(401);
  });

  it('tells a system what it asked for alone, signed by a secret shown once', async () => {
    const hook = await add();
    expect(hook.secret).toMatch(/^whsec_/);
    expect(await get(hook.id)).not.toHaveProperty('secret');
    expect(JSON.stringify(await prisma.webhookEndpoint.findMany())).not.toContain(hook.secret);
    await happened('created', 'm1');
    await happened('deleted', 'm1');
    expect(system.got).toHaveLength(1);
    const [{ url, body, headers }] = system.got as [SendInput];
    expect(url).toBe('https://other.test/hook');
    expect(JSON.parse(body)).toMatchObject({ event: 'webhooks.created', data: { id: 'm1' } });
    const signature = headers['x-webhook-signature']!;
    const at = Number(/t=(\d+)/.exec(signature)![1]);
    expect(verifySignature(signature, body, hook.secret, at)).toBe(true);
    expect(await deliveries(hook.id)).toMatchObject([{ status: 'delivered', attempts: 1 }]);

    // Another secret takes its place at once.
    const changed = await http().post(`${URL}/${hook.id}/secret`).set(bearer(admin)).expect(200);
    const next = (changed.body as Hook).secret;
    expect(next).not.toBe(hook.secret);
    await happened('updated', 'm1');
    const last = system.got.at(-1)!;
    expect(verifySignature(last.headers['x-webhook-signature'], last.body, next, at)).toBe(true);
  });

  it('says a thing once, however many times it is said', async () => {
    const hook = await add();
    await happened('created', 'm2', 'm2');
    await happened('created', 'm2', 'm2');
    expect(system.got).toHaveLength(1);
    expect(await deliveries(hook.id)).toHaveLength(1);
  });

  it('tries again when it was not taken, and gives up in the end; a person sends it again', async () => {
    const hook = await add();
    system.answer = down;
    await happened('created', 'm3');
    const [first] = await deliveries(hook.id);
    expect(first).toMatchObject({ status: 'waiting', attempts: 1, problem: 'http_500' });
    // Not its time yet: nothing is sent.
    await app.get<JobQueue>(JOB_QUEUE).enqueue(SEND_WEBHOOK, { deliveryId: first!.id });
    await sent(app);
    expect(system.got).toHaveLength(1);
    for (let i = 0; i < 5; i++) await due(first!.id);
    expect(await deliveries(hook.id)).toMatchObject([{ status: 'failed', attempts: 6 }]);
    // Every try names the same delivery: the other system knows it is one.
    expect(new Set(system.got.map((g) => g.headers['x-webhook-delivery'])).size).toBe(1);

    system.answer = { ok: true, status: 204, durationMs: 1 };
    const again = (id: string, delivery: string) =>
      http().post(`${URL}/${id}/deliveries/${delivery}/send`).set(bearer(admin));
    await again(hook.id, first!.id).expect(204);
    await sent(app);
    expect(await deliveries(hook.id)).toMatchObject([{ status: 'delivered', attempts: 1 }]);
    // Another's delivery is not this one's.
    await again((await add()).id, first!.id).expect(404);
  });

  it('is turned off after too many failures in a row, its maker told; and on again', async () => {
    const hook = await add();
    system.answer = down;
    await prisma.webhookEndpoint.update({
      where: { id: hook.id },
      data: { failures: PAUSE_AFTER_CONSECUTIVE_FAILURES - 1 },
    });
    await happened('created', 'm4');
    const off = await get(hook.id);
    expect(off.isActive).toBe(false);
    expect(off.pausedAt).not.toBeNull();
    const { emails } = await sent(app);
    expect(emails.at(-1)).toMatchObject({ to: 'admin@example.com' });
    expect(emails.at(-1)!.subject).toContain('نظام المحاسبة');
    // Off, it is told nothing, and what waited is given up.
    await happened('created', 'm5');
    const [waiting] = await deliveries(hook.id);
    await due(waiting!.id);
    expect(system.got).toHaveLength(1);
    expect(await deliveries(hook.id)).toMatchObject([{ status: 'failed', problem: 'turned_off' }]);

    system.answer = { ok: true, status: 200, durationMs: 5 };
    const test = await http().post(`${URL}/${hook.id}/test`).set(bearer(admin)).expect(200);
    expect(test.body).toEqual({ ok: true, statusCode: 200, problem: null });
    expect(JSON.parse(system.got.at(-1)!.body)).toMatchObject({ event: 'ping' });
    const on = await http()
      .patch(`${URL}/${hook.id}`)
      .set(bearer(admin))
      .send({ isActive: true })
      .expect(200);
    expect(on.body).toMatchObject({ isActive: true, pausedAt: null });
    await happened('created', 'm6');
    expect(system.got.at(-1)!.body).toContain('m6');
  });

  it('sends what a lost job left, and forgets what is a month old', async () => {
    const hook = await add();
    const row = (n: string, more: object) =>
      prisma.webhookDelivery.create({
        data: {
          ...{ endpointId: hook.id, event: 'webhooks.created', onceKey: n, data: { id: n } },
          ...more,
        },
      });
    const lost = await row('lost', { nextAttemptAt: new Date(Date.now() - HOUR) });
    await row('old', { status: 'delivered', createdAt: new Date(Date.now() - 31 * 24 * HOUR) });
    await app.get<JobQueue>(JOB_QUEUE).enqueue(TIDY_WEBHOOKS, {});
    await sent(app);
    expect(await deliveries(hook.id)).toMatchObject([{ id: lost.id, status: 'delivered' }]);
  });

  it('is sent elsewhere only by someone who may see all it is told of', async () => {
    const hook = await add();
    const service = app.get<IWebhooksService>(WEBHOOKS_SERVICE);
    const { id: userId } = await prisma.user.findFirstOrThrow();
    const blind = { scopeId: scope, userId, can: (key: string) => key === 'webhooks:update' };
    await expect(
      service.update(blind, hook.id, { url: 'https://theirs.test/hook' }),
    ).rejects.toMatchObject({ response: { errors: [{ field: 'events' }] } });
    // The rest stays theirs to change.
    expect(await service.update(blind, hook.id, { name: 'اسم' })).toMatchObject({ name: 'اسم' });
    const seeing = { ...blind, can: () => true };
    expect(await service.update(seeing, hook.id, { url: 'https://ours.test/hook' })).toMatchObject({
      url: 'https://ours.test/hook',
    });
  });

  it('is changed and deleted with what it was told', async () => {
    const hook = await add();
    await happened('created', 'm7');
    const changed = await http()
      .patch(`${URL}/${hook.id}`)
      .set(bearer(admin))
      .send({ events: ['webhooks.deleted'], name: 'آخر' })
      .expect(200);
    expect(changed.body).toMatchObject({ name: 'آخر', events: ['webhooks.deleted'] });
    await http()
      .patch(`${URL}/${hook.id}`)
      .set(bearer(admin))
      .send({ url: 'http://x' })
      .expect(400);
    await http().delete(`${URL}/${hook.id}`).set(bearer(admin)).expect(204);
    await http().get(`${URL}/${hook.id}`).set(bearer(admin)).expect(404);
    expect(await prisma.webhookDelivery.count()).toBe(0);
  });
  // rawasi:feature payment-links

  it('is told of a payment link paid', async () => {
    const hook = await add({ events: ['payment-links.paid'] });
    const link = await http()
      .post('/api/v1/payment-links')
      .set(bearer(admin))
      .send({ payerName: 'سارة', description: 'دفعة', amount: 50_000 })
      .expect(201);
    const { id, reference } = link.body as { id: string; reference: string };
    await http()
      .post(`/api/v1/payment-links/${id}/mark-paid`)
      .set(bearer(admin))
      .send({ note: 'حوالة' })
      .expect(200);
    await sent(app);
    const said = JSON.parse(system.got[0]!.body) as { data: object };
    expect(said.data).toMatchObject({ id, reference, amount: 50_000, via: 'manual' });
    // Whose it is, it reads by its own key: no name goes out.
    expect(system.got[0]!.body).not.toContain('سارة');
    expect(await deliveries(hook.id)).toHaveLength(1);
  });
  // rawasi:end payment-links
  // rawasi:feature organizations

  it('is each organization’s own', async () => {
    const hook = await add();
    await webhooks.happened('webhooks', 'created', {
      ...{ scopeId: OTHER_ORGANIZATION_ID, data: { id: 'theirs' } },
    });
    await sent(app);
    expect(system.got).toEqual([]);
    expect(await deliveries(hook.id)).toEqual([]);
  });
  // rawasi:end organizations
});
