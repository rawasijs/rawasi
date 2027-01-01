import 'reflect-metadata';
import { Controller, Get, Logger, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setupApp } from '@rawasi/nest-common';
import {
  ACCESS_TOKEN_VERIFIER,
  AuthenticationGuard,
  PermissionsGuard,
  RequirePermissions,
  type Principal,
} from '@rawasi/nest-auth';
import {
  PaymentError,
  type CreatePaymentInput,
  type PaymentEvent,
  type PaymentProvider,
  type SavedCard,
  type SavedCardChargeInput,
  type SavedCardCharges,
} from '@rawasi/payments';
import type { ApiErrorBody } from '@rawasi/shared';
import type { Plan, SubscriptionStatus } from '@rawasi/subscriptions';
import type {
  StoredInvoice,
  StoredPayment,
  StoredSubscription,
  SubscriptionInvoiceStatus,
  SubscriptionStore,
} from '../options';
import { RequiresFeature, SubscriptionGuard } from '../subscription.guard';
import { SubscriptionsModule } from '../subscriptions.module';
import { SubscriptionsService } from '../subscriptions.service';

const clone = <T>(v: T): T => structuredClone(v);
const page = <T>(all: T[], q: { page: number; limit: number }) => ({
  data: all.slice((q.page - 1) * q.limit, q.page * q.limit),
  total: all.length,
});

class MemoryStore implements SubscriptionStore {
  subs = new Map<string, { s: StoredSubscription; v: number }>();
  invs = new Map<string, StoredInvoice>();
  pays = new Map<string, StoredPayment>();
  create(s: StoredSubscription) {
    this.subs.set(s.id, { s: clone(s), v: 0 });
    return Promise.resolve();
  }
  find(id: string) {
    const row = this.subs.get(id);
    return Promise.resolve(row ? { subscription: clone(row.s), version: row.v } : null);
  }
  findBySubscriber(subscriberId: string) {
    const row = [...this.subs.values()]
      .filter((r) => r.s.subscriberId === subscriberId)
      .sort((a, b) => b.s.createdAt.getTime() - a.s.createdAt.getTime())[0];
    return Promise.resolve(row ? { subscription: clone(row.s), version: row.v } : null);
  }
  save(s: StoredSubscription, v: number) {
    const row = this.subs.get(s.id);
    if (!row || row.v !== v) return Promise.resolve(false);
    this.subs.set(s.id, { s: clone(s), v: v + 1 });
    return Promise.resolve(true);
  }
  due(today: string, afterId: string | null, limit: number) {
    const renews = (s: StoredSubscription) =>
      (s.status === 'active' || s.status === 'trialing') && s.periodEnd <= today;
    const retries = (s: StoredSubscription) =>
      (s.status === 'active' || s.status === 'past_due') &&
      s.retryOn !== null &&
      s.retryOn <= today;
    const rows = [...this.subs.values()]
      .map((r) => r.s)
      .filter((s) => (afterId === null || s.id > afterId) && (renews(s) || retries(s)))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    return Promise.resolve(rows.slice(0, limit).map(clone));
  }
  list(q: { page: number; limit: number; status?: SubscriptionStatus }) {
    const all = [...this.subs.values()]
      .map((r) => r.s)
      .filter((s) => !q.status || s.status === q.status);
    return Promise.resolve(page(all, q));
  }
  createInvoice(i: StoredInvoice) {
    this.invs.set(i.id, clone(i));
    return Promise.resolve();
  }
  findInvoice(id: string) {
    const i = this.invs.get(id);
    return Promise.resolve(i ? clone(i) : null);
  }
  addPayment(p: StoredPayment) {
    if (this.pays.has(p.id)) return Promise.resolve(false);
    this.pays.set(p.id, clone(p));
    return Promise.resolve(true);
  }
  findPayment(id: string) {
    const p = this.pays.get(id);
    return Promise.resolve(p ? clone(p) : null);
  }
  settlePayment(id: string, outcome: 'succeeded' | 'failed') {
    const p = this.pays.get(id);
    if (!p || p.outcome !== 'pending') return Promise.resolve(false);
    p.outcome = outcome;
    return Promise.resolve(true);
  }
  openInvoice(subscriptionId: string) {
    const i = [...this.invs.values()]
      .filter((x) => x.subscriptionId === subscriptionId && x.status === 'open')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    return Promise.resolve(i ? clone(i) : null);
  }
  saveInvoice(i: StoredInvoice, expected: SubscriptionInvoiceStatus) {
    const row = this.invs.get(i.id);
    if (!row || row.status !== expected) return Promise.resolve(false);
    this.invs.set(i.id, clone(i));
    return Promise.resolve(true);
  }
  invoices(subscriberId: string, q: { page: number; limit: number }) {
    const all = [...this.invs.values()]
      .filter((x) => x.subscriberId === subscriberId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return Promise.resolve(page(all, q));
  }
}

const CARD: SavedCard = {
  provider: 'stand-in',
  reference: { token: 'tok' },
  brand: 'MADA',
  last4: '1111',
};

/** A gateway that answers as each test sets it, and keeps what it was asked. */
class StandInGateway implements PaymentProvider, SavedCardCharges {
  constructor(
    readonly provider = 'stand-in',
    private readonly secret = 'ok',
    private readonly prefix = '',
  ) {}
  readonly keepsCardOnPaymentPage = true;
  payments: CreatePaymentInput[] = [];
  charges: SavedCardChargeInput[] = [];
  deleted: SavedCard[] = [];
  lookups: string[] = [];
  /** What `lookup` says of each payment; pending when not set. */
  lookupAnswers = new Map<string, Partial<PaymentEvent>>();
  /** What the next charges answer, in turn; succeeded when none is left. */
  chargeAnswers: (Partial<PaymentEvent> | Error)[] = [];
  createPayment(input: CreatePaymentInput) {
    this.payments.push(input);
    const id = `${this.prefix}pay-${this.payments.length}`;
    return Promise.resolve({
      id,
      reference: { paymentId: id },
      redirectUrl: `https://pay.example/${id}`,
    });
  }
  lookup(paymentId: string) {
    this.lookups.push(paymentId);
    return Promise.resolve(this.event(paymentId, this.lookupAnswers.get(paymentId) ?? {}));
  }
  refund() {
    return Promise.resolve({ id: 'r', status: 'succeeded' as const });
  }
  verifyWebhook(rawBody: Buffer | string) {
    const body = JSON.parse(rawBody.toString()) as Partial<PaymentEvent> & { secret?: string };
    if (body.secret !== this.secret) return Promise.resolve(null);
    return Promise.resolve(this.event(body.paymentId ?? '', { outcome: 'succeeded', ...body }));
  }
  chargeSavedCard(input: SavedCardChargeInput) {
    this.charges.push(input);
    const next = this.chargeAnswers.shift() ?? { outcome: 'succeeded' };
    if (next instanceof Error) return Promise.reject(next);
    const id = `chg-${this.charges.length}`;
    return Promise.resolve(this.event(id, { outcome: 'succeeded', amount: input.amount, ...next }));
  }
  deleteSavedCard(card: SavedCard) {
    this.deleted.push(card);
    return Promise.resolve();
  }
  private event(paymentId: string, answer: Partial<PaymentEvent>): PaymentEvent {
    return {
      eventId: `${paymentId}:${answer.outcome ?? 'pending'}`,
      eventType: 'x',
      paymentId,
      outcome: 'pending',
      reference: { paymentId },
      payload: {},
      ...answer,
    };
  }
}

const PLANS: Plan[] = [
  {
    key: 'basic',
    name: { ar: 'الأساسية', en: 'Basic' },
    prices: [{ interval: 'month', amount: 9_900 }],
    features: ['reports'],
  },
  {
    key: 'pro',
    name: { ar: 'الاحترافية' },
    prices: [{ interval: 'month', amount: 29_900 }],
    trialDays: 14,
    features: ['reports', 'api'],
    limits: { users: 20 },
  },
];

const store = new MemoryStore();
const gateway = new StandInGateway();
let current = gateway;
let earlier: StandInGateway[] = [];
let now = new Date('2027-01-31T09:00:00Z');
const onInvoicePaid = vi.fn();
const onInvoiceDue = vi.fn();
const onStatusChange = vi.fn();

const member = (id: string): Principal => ({
  type: 'user',
  id,
  userId: id,
  permissions: ['subscriptions:view', 'subscriptions:update'],
});
const users: Record<string, Principal> = {
  ...Object.fromEntries(
    ['noura', 'sara', 'layla', 'omar', 'reem', 'huda', 'nada'].map((id) => [id, member(id)]),
  ),
  admin: { type: 'user', id: 'admin', userId: 'admin', permissions: ['subscriptions:manage'] },
  guest: { type: 'user', id: 'guest', userId: 'guest', permissions: [] },
};

@Controller('reports')
class ReportsController {
  @Get('api')
  @RequirePermissions('subscriptions:view')
  @RequiresFeature('api')
  api() {
    return { ok: true };
  }
}

let app: INestApplication;
let service: SubscriptionsService;
beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [
      SubscriptionsModule.forRoot({
        store,
        plans: PLANS,
        provider: () => current,
        earlierProviders: () => earlier,
        payerOf: (id) => ({ givenName: id, email: `${id}@example.com` }),
        returnUrl: (invoice) => `https://app.example/billing/${invoice.id}`,
        onInvoicePaid,
        onInvoiceDue,
        onStatusChange,
        now: () => now,
      }),
    ],
    controllers: [ReportsController],
    providers: [
      { provide: ACCESS_TOKEN_VERIFIER, useValue: { verify: (t: string) => users[t] ?? null } },
      { provide: APP_GUARD, useClass: AuthenticationGuard },
      { provide: APP_GUARD, useClass: PermissionsGuard },
      { provide: APP_GUARD, useClass: SubscriptionGuard },
    ],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false, rawBody: true });
  setupApp(app);
  await app.init();
  service = app.get(SubscriptionsService);
});
afterAll(() => app.close());
beforeEach(() => {
  vi.clearAllMocks();
});

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const as = (who: string) => ({ authorization: `Bearer ${who}` });
const code = (r: request.Response) => (r.body as ApiErrorBody).errors[0]?.code;
const webhook = (body: Record<string, unknown>) =>
  request(server())
    .post('/api/subscriptions/webhook')
    .set('content-type', 'application/json')
    .send(JSON.stringify(body));
const subscriptionOf = async (who: string) => (await store.findBySubscriber(who))!.subscription;
const openInvoiceOf = async (who: string) =>
  (await store.openInvoice((await subscriptionOf(who)).id))!;
interface Summary {
  subscription: { status: string; card: unknown } | null;
  openInvoice: { id: string } | null;
  access: boolean;
}

describe('subscribing and paying the first invoice', () => {
  it('lists the plans to anyone', async () => {
    const r = await request(server()).get('/api/subscriptions/plans').expect(200);
    expect(r.body).toEqual([
      expect.objectContaining({
        key: 'basic',
        trialDays: 0,
        prices: [{ interval: 'month', amount: 9_900 }],
      }),
      expect.objectContaining({ key: 'pro', trialDays: 14, limits: { users: 20 } }),
    ]);
  });

  it('starts incomplete with the first invoice, paid on the gateway’s page, and keeps the card', async () => {
    const started = await request(server())
      .post('/api/subscriptions/mine')
      .set(as('noura'))
      .send({ plan: 'basic', interval: 'month' })
      .expect(201);
    expect(started.body).toMatchObject({
      subscription: { status: 'incomplete', periodStart: '2027-01-31', periodEnd: '2027-02-28' },
      invoice: { reason: 'subscribe', total: 9_900, status: 'open' },
    });
    const invoiceId = (started.body as { invoice: { id: string } }).invoice.id;
    const before = await request(server()).get('/api/subscriptions/mine').set(as('noura'));
    expect((before.body as Summary).access).toBe(false);

    const checkout = await request(server())
      .post(`/api/subscriptions/mine/invoices/${invoiceId}/checkout`)
      .set(as('noura'))
      .send({})
      .expect(200);
    expect(checkout.body).toEqual({ redirectUrl: 'https://pay.example/pay-1' });
    expect(gateway.payments[0]).toMatchObject({
      amount: 9_900,
      orderReference: invoiceId,
      saveCard: true,
      returnUrl: `https://app.example/billing/${invoiceId}`,
      customer: { givenName: 'noura', email: 'noura@example.com' },
    });

    gateway.lookupAnswers.set('pay-1', { outcome: 'succeeded', amount: 9_900, savedCard: CARD });
    const confirmed = await request(server())
      .post(`/api/subscriptions/mine/invoices/${invoiceId}/confirm`)
      .set(as('noura'))
      .expect(200);
    expect(confirmed.body).toMatchObject({ status: 'paid' });
    const mine = await request(server()).get('/api/subscriptions/mine').set(as('noura'));
    expect(mine.body).toMatchObject({
      access: true,
      openInvoice: null,
      subscription: {
        status: 'active',
        card: { provider: 'stand-in', brand: 'MADA', last4: '1111' },
      },
    });
    expect(JSON.stringify(mine.body)).not.toContain('"token"');
    expect(onInvoicePaid).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith(
      expect.objectContaining({ previous: 'incomplete' }),
    );

    // The gateway's webhook about the same payment changes nothing.
    await webhook({ secret: 'ok', paymentId: 'pay-1', amount: 9_900 }).expect(200);
    expect(onInvoicePaid).toHaveBeenCalledTimes(1);
  });

  it('refuses a second subscription, an unknown plan and another’s invoice', async () => {
    const again = await request(server())
      .post('/api/subscriptions/mine')
      .set(as('noura'))
      .send({ plan: 'basic', interval: 'month' })
      .expect(409);
    expect(code(again)).toBe('SUBSCRIPTION_EXISTS');
    const gold = await request(server())
      .post('/api/subscriptions/mine')
      .set(as('sara'))
      .send({ plan: 'gold', interval: 'month' })
      .expect(400);
    expect(code(gold)).toBe('PLAN_NOT_FOUND');
    await request(server())
      .post('/api/subscriptions/mine')
      .set(as('sara'))
      .send({ plan: 'basic', interval: 'week' })
      .expect(400);
    const nouras = [...store.invs.values()][0]!;
    const theirs = await request(server())
      .post(`/api/subscriptions/mine/invoices/${nouras.id}/checkout`)
      .set(as('sara'))
      .send({})
      .expect(404);
    expect(code(theirs)).toBe('NOT_FOUND');
  });

  it('asks for a session and for the permissions', async () => {
    await request(server()).get('/api/subscriptions/mine').expect(401);
    await request(server()).get('/api/subscriptions/mine').set(as('guest')).expect(403);
    await request(server()).get('/api/subscriptions').set(as('noura')).expect(403);
    const all = await request(server()).get('/api/subscriptions').set(as('admin')).expect(200);
    expect(all.body).toMatchObject({ meta: { total: 1, page: 1 } });
  });

  it('says so when no gateway is set up', async () => {
    const { invoice } = await service.subscribe('nada', {
      plan: 'basic',
      interval: 'month',
      quantity: 1,
    });
    const refuse = vi
      .spyOn(gateway, 'createPayment')
      .mockRejectedValueOnce(new PaymentError('PAYMENT_NOT_CONFIGURED', 'none', 'no key'));
    const r = await request(server())
      .post(`/api/subscriptions/mine/invoices/${invoice!.id}/checkout`)
      .set(as('nada'))
      .send({})
      .expect(503);
    expect(code(r)).toBe('PAYMENT_NOT_CONFIGURED');
    refuse.mockRestore();
    await service.cancel('nada', { immediately: true });
  });

  it('refuses a webhook that is not the gateway’s', async () => {
    await webhook({ secret: 'no', paymentId: 'pay-1' }).expect(401);
  });
});

describe('paying by link', () => {
  it('finds the invoice of any page the payer opened, and logs a second payment to refund', async () => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { invoice } = await service.subscribe('sara', {
      plan: 'basic',
      interval: 'month',
      quantity: 1,
    });
    await service.checkout('sara', invoice!.id);
    await service.checkout('sara', invoice!.id);
    expect(gateway.payments.slice(-2).map((p) => p.orderReference)).toEqual([
      invoice!.id,
      invoice!.id,
    ]);

    // Paid on the first page, though the invoice names the second one now.
    await webhook({ secret: 'ok', paymentId: 'pay-2', amount: 9_900 }).expect(200);
    expect(await store.findInvoice(invoice!.id)).toMatchObject({
      status: 'paid',
      paymentId: 'pay-2',
    });
    expect(onInvoicePaid).toHaveBeenCalledTimes(1);

    await webhook({ secret: 'ok', paymentId: 'pay-3', amount: 9_900 }).expect(200);
    expect(await store.findInvoice(invoice!.id)).toMatchObject({ paymentId: 'pay-2' });
    expect(onInvoicePaid).toHaveBeenCalledTimes(1);
    expect(errors).toHaveBeenCalledWith(expect.stringMatching(/pay-3 .*refund it/));
    errors.mockRestore();
    await service.cancel('sara', { immediately: true });
  });
});

describe('a gateway changed while payments are on their way', () => {
  const next = new StandInGateway('next', 'new', 'n-');
  afterAll(() => {
    current = gateway;
    earlier = [];
  });

  const opened = async (who: string) => {
    const { invoice } = await service.subscribe(who, {
      plan: 'basic',
      interval: 'month',
      quantity: 1,
    });
    const session = await service.checkout(who, invoice!.id);
    return { invoiceId: invoice!.id, paymentId: session.id };
  };

  it('asks the gateway each payment was made at, and opens new ones at the current', async () => {
    current = gateway;
    const { invoiceId, paymentId } = await opened('first');
    expect((await store.findPayment(paymentId))!.provider).toBe('stand-in');
    current = next;
    earlier = [gateway];
    gateway.lookupAnswers.set(paymentId, { outcome: 'succeeded', amount: 9_900 });
    expect(await service.confirm('first', invoiceId)).toMatchObject({ status: 'paid', paymentId });
    expect(gateway.lookups.at(-1)).toBe(paymentId);
    expect(next.lookups).toEqual([]);
    await service.cancel('first', { immediately: true });
    const after = await opened('second');
    expect(after.paymentId).toBe('n-pay-1');
    await service.cancel('second', { immediately: true });
  });

  it('takes the webhooks of both, each of its own payments only', async () => {
    current = gateway;
    earlier = [];
    const { invoiceId, paymentId } = await opened('third');
    current = next;
    earlier = [gateway];
    const paid = { paymentId, amount: 9_900 };
    await webhook({ secret: 'no', ...paid }).expect(401);
    // The new gateway knows nothing of a payment made at the old one.
    await webhook({ secret: 'new', ...paid }).expect(200);
    expect((await store.findInvoice(invoiceId))!.status).toBe('open');
    // One that fails to check it does not keep the others from it.
    vi.spyOn(next, 'verifyWebhook').mockRejectedValueOnce(new Error('unreachable'));
    await webhook({ secret: 'ok', ...paid }).expect(200);
    expect((await store.findInvoice(invoiceId))!.status).toBe('paid');
    await service.cancel('third', { immediately: true });
  });
});

describe('the daily run', () => {
  it('renews on the renewal date and charges the kept card', async () => {
    expect(await service.runDue('2027-02-27')).toEqual({
      renewed: 0,
      paid: 0,
      failed: 0,
      ended: 0,
    });
    expect(await service.runDue('2027-02-28')).toEqual({
      renewed: 1,
      paid: 1,
      failed: 0,
      ended: 0,
    });
    expect(await subscriptionOf('noura')).toMatchObject({
      status: 'active',
      periodStart: '2027-02-28',
      periodEnd: '2027-03-31',
    });
    const charge = gateway.charges.at(-1)!;
    expect(charge).toMatchObject({ amount: 9_900, card: CARD, customer: { givenName: 'noura' } });
    expect(charge.chargeReference).toMatch(/-1$/);
    expect(onInvoicePaid).toHaveBeenCalledTimes(1);
  });

  it('tries a declined renewal again after a day, as a new charge', async () => {
    gateway.chargeAnswers = [{ outcome: 'failed' }];
    expect(await service.runDue('2027-03-31')).toMatchObject({ renewed: 1, failed: 1 });
    expect(await subscriptionOf('noura')).toMatchObject({
      status: 'past_due',
      retryOn: '2027-04-01',
    });
    expect(onInvoiceDue).toHaveBeenCalledTimes(1);
    const declined = gateway.charges.at(-1)!.chargeReference;

    expect(await service.runDue('2027-04-01')).toMatchObject({ paid: 1 });
    expect(gateway.charges.at(-1)!.chargeReference).not.toBe(declined);
    expect(await subscriptionOf('noura')).toMatchObject({
      status: 'active',
      retryOn: null,
      failedAttempts: 0,
    });
  });

  it('sends a charge the gateway did not take again the next day, counting nothing', async () => {
    gateway.chargeAnswers = [
      new PaymentError('PAYMENT_PROVIDER_UNREACHABLE', 'stand-in', 'no answer in time'),
    ];
    expect(await service.runDue('2027-04-30')).toEqual({
      renewed: 1,
      paid: 0,
      failed: 0,
      ended: 0,
    });
    expect(await subscriptionOf('noura')).toMatchObject({
      status: 'active',
      failedAttempts: 0,
      retryOn: '2027-05-01',
    });
    expect((await openInvoiceOf('noura')).attempts).toBe(0);
    expect(onInvoiceDue).not.toHaveBeenCalled();
    const first = gateway.charges.at(-1)!.chargeReference;

    expect(await service.runDue('2027-05-01')).toMatchObject({ paid: 1 });
    expect(gateway.charges.at(-1)!.chargeReference).toBe(first);
    expect(await subscriptionOf('noura')).toMatchObject({ status: 'active', retryOn: null });
  });

  it('asks about a pending charge the next day instead of charging again', async () => {
    gateway.chargeAnswers = [{ outcome: 'pending' }];
    expect(await service.runDue('2027-05-31')).toMatchObject({ renewed: 1, paid: 0 });
    const pending = (await openInvoiceOf('noura')).paymentId!;
    expect(await subscriptionOf('noura')).toMatchObject({ retryOn: '2027-06-01' });
    const charges = gateway.charges.length;

    gateway.lookupAnswers.set(pending, { outcome: 'succeeded', amount: 9_900 });
    expect(await service.runDue('2027-06-01')).toMatchObject({ paid: 1 });
    expect(gateway.lookups.at(-1)).toBe(pending);
    expect(gateway.charges).toHaveLength(charges);
    expect(await subscriptionOf('noura')).toMatchObject({ status: 'active', retryOn: null });
  });

  it('counts a pending charge its webhook says failed, once', async () => {
    gateway.chargeAnswers = [{ outcome: 'pending' }];
    await service.runDue('2027-06-30');
    const pending = (await openInvoiceOf('noura')).paymentId!;
    now = new Date('2027-06-30T12:00:00Z');
    await webhook({ secret: 'ok', paymentId: pending, outcome: 'failed' }).expect(200);
    await webhook({ secret: 'ok', paymentId: pending, outcome: 'failed' }).expect(200);
    expect(await subscriptionOf('noura')).toMatchObject({
      status: 'past_due',
      failedAttempts: 1,
      retryOn: '2027-07-01',
    });
    expect((await openInvoiceOf('noura')).attempts).toBe(1);
    expect(onInvoiceDue).toHaveBeenCalledTimes(1);
    expect(await service.runDue('2027-07-01')).toMatchObject({ paid: 1 });
  });

  it('sets a charge with an unknown outcome aside for a person', async () => {
    gateway.chargeAnswers = [new PaymentError('CHARGE_OUTCOME_UNKNOWN', 'stand-in', 'no answer')];
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    await service.runDue('2027-07-31');
    const invoice = await openInvoiceOf('noura');
    expect(invoice.attention).toMatch(/check its dashboard/);
    expect(errors).toHaveBeenCalledWith(invoice.attention);
    errors.mockRestore();
    expect(await service.runDue('2027-08-01')).toMatchObject({ renewed: 0, paid: 0 });

    await request(server())
      .post(`/api/subscriptions/invoices/${invoice.id}/resolve`)
      .set(as('noura'))
      .send({ outcome: 'paid' })
      .expect(403);
    const resolved = await request(server())
      .post(`/api/subscriptions/invoices/${invoice.id}/resolve`)
      .set(as('admin'))
      .send({ outcome: 'paid' })
      .expect(200);
    expect(resolved.body).toMatchObject({ status: 'paid', attention: null });
    const twice = await request(server())
      .post(`/api/subscriptions/invoices/${invoice.id}/resolve`)
      .set(as('admin'))
      .send({ outcome: 'unpaid' })
      .expect(409);
    expect(code(twice)).toBe('INVOICE_NOT_OPEN');
  });

  it('cancels after the last failed retry, and voids the invoice', async () => {
    gateway.chargeAnswers = Array.from({ length: 4 }, () => ({ outcome: 'failed' as const }));
    await service.runDue('2027-08-31');
    await service.runDue('2027-09-01');
    await service.runDue('2027-09-04');
    expect(await subscriptionOf('noura')).toMatchObject({
      status: 'past_due',
      retryOn: '2027-09-11',
    });
    expect(await service.runDue('2027-09-11')).toMatchObject({ failed: 1, ended: 1 });
    const ended = await subscriptionOf('noura');
    expect(ended).toMatchObject({ status: 'canceled', endedOn: '2027-09-11' });
    const voided = [...store.invs.values()].filter(
      (i) => i.subscriptionId === ended.id && i.status === 'void',
    );
    expect(voided).toHaveLength(1);
    expect(onStatusChange).toHaveBeenCalledWith(
      expect.objectContaining({
        previous: 'past_due',
        subscription: expect.objectContaining({ status: 'canceled' }) as unknown,
      }),
    );
  });
});

describe('trials, changes and cancelling', () => {
  it('ends a trial into an invoice; with no card the payer is asked to pay it', async () => {
    now = new Date('2027-01-01T09:00:00Z');
    const r = await request(server())
      .post('/api/subscriptions/mine')
      .set(as('layla'))
      .send({ plan: 'pro', interval: 'month' })
      .expect(201);
    expect(r.body).toMatchObject({
      subscription: { status: 'trialing', trialEnd: '2027-01-15' },
      invoice: null,
    });
    await service.runDue('2027-01-15');
    expect(await subscriptionOf('layla')).toMatchObject({
      status: 'past_due',
      retryOn: '2027-01-16',
    });
    expect(onInvoiceDue).toHaveBeenCalledWith(
      expect.objectContaining({
        invoice: expect.objectContaining({ reason: 'renewal', total: 29_900 }) as unknown,
      }),
    );
  });

  it('charges an upgrade’s days left to the kept card at once', async () => {
    now = new Date('2027-01-10T09:00:00Z');
    const { invoice } = await service.subscribe('omar', {
      plan: 'basic',
      interval: 'month',
      quantity: 1,
    });
    const session = await service.checkout('omar', invoice!.id);
    gateway.lookupAnswers.set(session.id, {
      outcome: 'succeeded',
      amount: invoice!.total,
      savedCard: CARD,
    });
    await service.confirm('omar', invoice!.id);

    now = new Date('2027-01-26T09:00:00Z');
    const r = await request(server())
      .post('/api/subscriptions/mine/change')
      .set(as('omar'))
      .send({ plan: 'pro', interval: 'month' })
      .expect(200);
    // 15 of 31 days left: −4,790 for Basic, +14,468 for Pro.
    expect(r.body).toMatchObject({
      subscription: { plan: 'pro', status: 'active' },
      invoice: { reason: 'change', total: 9_678, status: 'paid' },
    });
    expect(gateway.charges.at(-1)).toMatchObject({ amount: 9_678 });
  });

  it('gives one trial: subscribing again after it is paid for', async () => {
    now = new Date('2027-03-01T09:00:00Z');
    const pro = { plan: 'pro', interval: 'month', quantity: 1 } as const;
    expect((await service.subscribe('again', pro)).subscription.status).toBe('trialing');
    for (let i = 0; i < 2; i++) {
      await service.cancel('again', { immediately: true });
      const next = await service.subscribe('again', pro);
      expect(next).toMatchObject({
        subscription: { status: 'incomplete' },
        invoice: { total: 29_900 },
      });
    }
    await service.cancel('again', { immediately: true });
    // Unless the project says so.
    expect((await service.subscribe('again', pro, { trial: true })).subscription.status).toBe(
      'trialing',
    );
  });

  it('keeps a larger invoice due when a smaller one asked for beside it is paid', async () => {
    now = new Date('2027-01-10T09:00:00Z');
    const basic = (quantity: number) => ({ plan: 'basic', interval: 'month', quantity }) as const;
    const pay = async (id: string, total: number) => {
      const session = await service.checkout('twice', id);
      gateway.lookupAnswers.set(session.id, { outcome: 'succeeded', amount: total });
      return service.confirm('twice', id);
    };
    const first = (await service.subscribe('twice', basic(1))).invoice!;
    await pay(first.id, first.total);

    const [a, b] = await Promise.all([
      service.changePlan('twice', basic(100)),
      service.changePlan('twice', basic(101)),
    ]);
    const [large, small] = [a.invoice!, b.invoice!].sort((x, y) => y.total - x.total);
    expect(large!.total).toBeGreaterThan(small!.total * 50);
    expect((await pay(small!.id, small!.total)).status).toBe('paid');
    expect(await subscriptionOf('twice')).toMatchObject({ status: 'past_due' });
    expect((await subscriptionOf('twice')).retryOn).not.toBeNull();
    expect((await openInvoiceOf('twice')).id).toBe(large!.id);
    await pay(large!.id, large!.total);
    expect(await subscriptionOf('twice')).toMatchObject({ status: 'active', retryOn: null });
  });

  it('changes nothing while an invoice waits', async () => {
    const { subscription } = (await store.findBySubscriber('twice'))!;
    const open = { ...[...store.invs.values()].find((i) => i.subscriberId === 'twice')! };
    await store.createInvoice({ ...open, id: 'waiting', status: 'open' });
    await expect(
      service.changePlan('twice', { plan: 'pro', interval: 'month', quantity: 1 }),
    ).rejects.toMatchObject({ response: { errors: [{ code: 'SUBSCRIPTION_NOT_CHANGEABLE' }] } });
    expect((await subscriptionOf('twice')).plan).toBe(subscription.plan);
    store.invs.delete('waiting');
  });

  it('cancels at the period’s end, takes it back, and forgets the card', async () => {
    const leaving = await request(server())
      .post('/api/subscriptions/mine/cancel')
      .set(as('omar'))
      .send({})
      .expect(200);
    expect(leaving.body).toMatchObject({ cancelAtPeriodEnd: true, status: 'active' });
    const back = await request(server())
      .post('/api/subscriptions/mine/resume')
      .set(as('omar'))
      .expect(200);
    expect(back.body).toMatchObject({ cancelAtPeriodEnd: false });
    const forgotten = await request(server())
      .delete('/api/subscriptions/mine/card')
      .set(as('omar'))
      .expect(200);
    expect(forgotten.body).toMatchObject({ card: null });
    expect(gateway.deleted).toEqual([CARD]);
    const ended = await request(server())
      .post('/api/subscriptions/mine/cancel')
      .set(as('omar'))
      .send({ immediately: true })
      .expect(200);
    expect(ended.body).toMatchObject({ status: 'canceled' });
    const resume = await request(server())
      .post('/api/subscriptions/mine/resume')
      .set(as('omar'))
      .expect(409);
    expect(code(resume)).toBe('SUBSCRIPTION_ENDED');
  });

  it('lists my invoices, newest first, paged', async () => {
    const r = await request(server())
      .get('/api/subscriptions/mine/invoices?limit=1')
      .set(as('omar'))
      .expect(200);
    expect(r.body).toMatchObject({ meta: { total: 2, page: 1, limit: 1 } });
    expect((r.body as { data: { reason: string }[] }).data[0]!.reason).toBe('change');
  });

  it('voids what is left to pay when it is cancelled at once', async () => {
    now = new Date('2027-02-01T09:00:00Z');
    const { invoice } = await service.subscribe('reem', {
      plan: 'basic',
      interval: 'month',
      quantity: 1,
    });
    await request(server())
      .post('/api/subscriptions/mine/cancel')
      .set(as('reem'))
      .send({})
      .expect(200);
    expect(await store.findInvoice(invoice!.id)).toMatchObject({ status: 'void' });
    const pay = await request(server())
      .post(`/api/subscriptions/mine/invoices/${invoice!.id}/checkout`)
      .set(as('reem'))
      .send({})
      .expect(409);
    expect(code(pay)).toBe('INVOICE_NOT_OPEN');
  });
});

describe('what a plan opens', () => {
  it('asks for a subscription, then for a plan that opens the feature', async () => {
    const none = await request(server()).get('/api/reports/api').set(as('huda')).expect(402);
    expect(code(none)).toBe('SUBSCRIPTION_REQUIRED');
    now = new Date('2027-01-05T09:00:00Z');
    await service.subscribe(
      'huda',
      { plan: 'basic', interval: 'month', quantity: 1 },
      { discount: { type: 'percent', value: 10_000, periodsLeft: 1 } },
    );
    const basic = await request(server()).get('/api/reports/api').set(as('huda')).expect(403);
    expect(code(basic)).toBe('PLAN_FEATURE_MISSING');
    expect(await service.hasFeature('huda', 'reports')).toBe(true);
    await service.changePlan('huda', { plan: 'pro', interval: 'month', quantity: 1 });
    await request(server()).get('/api/reports/api').set(as('huda')).expect(200);
  });
});

describe('who pays', () => {
  const service = (subscriberOf?: (user: unknown, request: unknown) => string | null) =>
    new SubscriptionsService({
      store,
      plans: PLANS,
      provider: () => gateway,
      returnUrl: () => 'https://app.example/billing',
      subscriberOf,
    });

  it('is the signed-in person by default', async () => {
    expect(await service().subscriberOf({ id: 'k1', userId: 'noura' })).toBe('noura');
  });

  it('is what subscriberOf reads from the request: the organization it acts in', async () => {
    const pays = service(
      (_user, request) => (request as { organization?: { id: string } }).organization?.id ?? null,
    );
    expect(await pays.subscriberOf({ userId: 'noura' }, { organization: { id: 'org-1' } })).toBe(
      'org-1',
    );
    await expect(pays.subscriberOf({ userId: 'noura' }, {})).rejects.toMatchObject({
      status: 401,
    });
  });
});
