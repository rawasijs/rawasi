import { Controller, Get, Module, type INestApplication } from '@nestjs/common';
import { RequirePermissions } from '@rawasi/nest-auth';
import { RequiresFeature, SubscriptionsService } from '@rawasi/nest-subscriptions';
import type {
  CreatePaymentInput,
  PaymentEvent,
  PaymentProvider,
  SavedCard,
  SavedCardChargeInput,
  SavedCardCharges,
} from '@rawasi/payments';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FEATURES } from '../../src/modules/billing/plans';
import { PAYMENT_GATEWAYS, type PaymentGateways } from '../../src/payments/payments.module';
import {
  addOrganization,
  addPerson,
  bearer,
  createTestApp,
  resetDatabase,
  sent,
  tokenFor,
  type ErrorBody,
} from './harness';

const CARD: SavedCard = {
  provider: 'stand-in',
  reference: { token: 'tok_1' },
  brand: 'MADA',
  last4: '4242',
};

/** The payment gateway, standing in: its page, what it says of a payment, a kept card's charges. */
class StandInGateway implements PaymentProvider, SavedCardCharges {
  readonly provider = 'stand-in';
  readonly keepsCardOnPaymentPage = true;
  payments: CreatePaymentInput[] = [];
  charges: SavedCardChargeInput[] = [];
  /** What `lookup` says of each payment: pending until set. */
  answers = new Map<string, Partial<PaymentEvent>>();

  createPayment(input: CreatePaymentInput) {
    this.payments.push(input);
    const id = `pay_${this.payments.length}`;
    return Promise.resolve({ id, reference: { id }, redirectUrl: `https://pay.example/${id}` });
  }
  lookup(paymentId: string) {
    return Promise.resolve(this.event(paymentId, this.answers.get(paymentId) ?? {}));
  }
  refund() {
    return Promise.resolve({ id: 'refund_1', status: 'succeeded' as const });
  }
  /** A webhook is the gateway's when it carries the shared secret. */
  verifyWebhook(rawBody: Buffer | string, headers: Record<string, string | string[] | undefined>) {
    if (headers['x-signature'] !== 'stand-in-secret') return Promise.resolve(null);
    const body = JSON.parse(rawBody.toString()) as { id: string; amount: number };
    return Promise.resolve(this.event(body.id, { outcome: 'succeeded', amount: body.amount }));
  }
  chargeSavedCard(input: SavedCardChargeInput) {
    this.charges.push(input);
    const id = `charge_${this.charges.length}`;
    return Promise.resolve(this.event(id, { outcome: 'succeeded', amount: input.amount }));
  }
  deleteSavedCard() {
    return Promise.resolve();
  }
  private event(paymentId: string, answer: Partial<PaymentEvent>): PaymentEvent {
    return {
      eventId: `${paymentId}:${answer.outcome ?? 'pending'}`,
      eventType: 'stand-in',
      paymentId,
      outcome: 'pending',
      reference: { id: paymentId },
      payload: {},
      ...answer,
    };
  }
}

/** A route only a plan with exports opens, as a project's own would be. */
@Controller('exports-probe')
class ExportsProbeController {
  @Get()
  @RequirePermissions('subscriptions:view')
  @RequiresFeature(FEATURES.exports)
  probe() {
    return { ok: true };
  }
}
@Module({ controllers: [ExportsProbeController] })
class ExportsProbeModule {}

interface Mine {
  subscription: {
    id: string;
    plan: string;
    status: string;
    periodEnd: string;
    trialEnd: string | null;
    cancelAtPeriodEnd: boolean;
    card: { brand?: string; last4?: string } | null;
  } | null;
  plan: { key: string } | null;
  openInvoice: { id: string; total: number } | null;
  access: boolean;
}
interface Started {
  subscription: { status: string };
  invoice: { id: string; total: number; vat: number; status: string } | null;
}

describe('subscriptions', () => {
  const prisma = new PrismaClient();
  const gateway = new StandInGateway();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let sara: string;
  let omar: string;
  /** Sara's and Omar's organizations: each pays for its own subscription. */
  let saraOrg: string;
  let omarOrg: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const mine = async (token: string, organizationId?: string) =>
    (await http().get('/api/v1/subscriptions/mine').set(bearer(token, organizationId)).expect(200))
      .body as Mine;

  beforeAll(async () => {
    await resetDatabase(prisma);
    // An organization's owners manage its subscription (they hold every organization key).
    const saras = await addOrganization(prisma, 'Sara Co');
    const omars = await addOrganization(prisma, 'Omar Co');
    saraOrg = saras.id;
    omarOrg = omars.id;
    await addPerson(prisma, 'sara@example.com', { roleId: saras.roles.owner.id });
    await addPerson(prisma, 'omar@example.com', { roleId: omars.roles.owner.id });
    app = await createTestApp(
      (b) =>
        b.overrideProvider(PAYMENT_GATEWAYS).useValue({
          current: () => Promise.resolve(gateway),
          earlier: () => Promise.resolve([]),
        } satisfies PaymentGateways),
      [ExportsProbeModule],
    );
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    sara = await tokenFor(app, prisma, 'sara@example.com');
    omar = await tokenFor(app, prisma, 'omar@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lists the plans to anyone, with their prices, trial days, features and limits', async () => {
    const plans = (await http().get('/api/v1/subscriptions/plans').expect(200)).body as {
      key: string;
      trialDays: number;
      prices: { interval: string; amount: number }[];
    }[];
    expect(plans.map((p) => p.key)).toEqual(['basic', 'pro']);
    expect(plans[0]!.prices).toEqual([
      { interval: 'month', amount: 4_900 },
      { interval: 'year', amount: 49_000 },
    ]);
    expect(plans[1]).toMatchObject({
      trialDays: 14,
      features: ['exports'],
      limits: { members: 50 },
    });
  });

  it('shows nobody’s subscription before they subscribe; asks for a session', async () => {
    expect(await mine(viewer)).toEqual({
      subscription: null,
      plan: null,
      openInvoice: null,
      access: false,
    });
    await http().get('/api/v1/subscriptions/mine').expect(401);
  });

  it('checks the choice and the permission before subscribing', async () => {
    const choice = { plan: 'basic', interval: 'month' };
    await http().post('/api/v1/subscriptions/mine').send(choice).expect(401);
    await http().post('/api/v1/subscriptions/mine').set(bearer(viewer)).send(choice).expect(403);
    const unknown = await http()
      .post('/api/v1/subscriptions/mine')
      .set(bearer(sara, saraOrg))
      .send({ plan: 'gold', interval: 'month' })
      .expect(400);
    expect(code(unknown)).toBe('PLAN_NOT_FOUND');
    await http()
      .post('/api/v1/subscriptions/mine')
      .set(bearer(sara, saraOrg))
      .send({ plan: 'basic', interval: 'week' })
      .expect(400);
    await http()
      .post('/api/v1/subscriptions/mine')
      .set(bearer(sara, saraOrg))
      .send({ plan: 'basic', interval: 'month', quantity: 0 })
      .expect(400);
  });

  it('subscribes with the first invoice, paid on the gateway’s page, the card kept', async () => {
    const started = (
      await http()
        .post('/api/v1/subscriptions/mine')
        .set(bearer(sara, saraOrg))
        .send({ plan: 'basic', interval: 'month' })
        .expect(201)
    ).body as Started;
    expect(started).toMatchObject({
      subscription: { status: 'incomplete' },
      invoice: { total: 4_900, vat: 639, status: 'open' },
    });
    const invoiceId = started.invoice!.id;
    const again = await http()
      .post('/api/v1/subscriptions/mine')
      .set(bearer(sara, saraOrg))
      .send({ plan: 'pro', interval: 'month' })
      .expect(409);
    expect(code(again)).toBe('SUBSCRIPTION_EXISTS');

    const checkout = await http()
      .post(`/api/v1/subscriptions/mine/invoices/${invoiceId}/checkout`)
      .set(bearer(sara, saraOrg))
      .send({ locale: 'ar' })
      .expect(200);
    expect(checkout.body).toEqual({ redirectUrl: 'https://pay.example/pay_1' });
    expect(gateway.payments[0]).toMatchObject({
      amount: 4_900,
      orderReference: invoiceId,
      saveCard: true,
      locale: 'ar',
      returnUrl: `http://localhost:5173/subscription?invoice=${invoiceId}`,
      customer: { givenName: 'Sara Co', email: 'sara@example.com' },
    });
    // Someone else's invoice, or none at all.
    await http()
      .post(`/api/v1/subscriptions/mine/invoices/${invoiceId}/checkout`)
      .set(bearer(omar, omarOrg))
      .send({})
      .expect(404);
    await http()
      .post('/api/v1/subscriptions/mine/invoices/not-a-uuid/checkout')
      .set(bearer(sara, saraOrg))
      .send({})
      .expect(400);

    gateway.answers.set('pay_1', { outcome: 'succeeded', amount: 4_900, savedCard: CARD });
    const paid = await http()
      .post(`/api/v1/subscriptions/mine/invoices/${invoiceId}/confirm`)
      .set(bearer(sara, saraOrg))
      .expect(200);
    expect(paid.body).toMatchObject({ status: 'paid' });
    expect(await mine(sara, saraOrg)).toMatchObject({
      subscription: { status: 'active', card: { brand: 'MADA', last4: '4242' } },
      plan: { key: 'basic' },
      openInvoice: null,
      access: true,
    });
  });

  it('believes only the gateway’s webhooks, and settles a payment once', async () => {
    const body = JSON.stringify({ id: 'pay_1', amount: 4_900 });
    await http()
      .post('/api/v1/subscriptions/webhook')
      .set('content-type', 'application/json')
      .send(body)
      .expect(401);
    await http()
      .post('/api/v1/subscriptions/webhook')
      .set('content-type', 'application/json')
      .set('x-signature', 'stand-in-secret')
      .send(body)
      .expect(200);
    const invoices = (
      await http().get('/api/v1/subscriptions/mine/invoices').set(bearer(sara, saraOrg)).expect(200)
    ).body as { data: { status: string }[]; meta: { total: number } };
    expect(invoices.meta.total).toBe(1);
    expect(invoices.data[0]!.status).toBe('paid');
  });

  it('renews on the renewal date, charging the kept card', async () => {
    const before = (await mine(sara, saraOrg)).subscription!;
    const run = await app.get(SubscriptionsService).runDue(before.periodEnd);
    expect(run).toMatchObject({ renewed: 1, paid: 1, failed: 0 });
    expect(gateway.charges.at(-1)).toMatchObject({ amount: 4_900, card: CARD });
    const after = (await mine(sara, saraOrg)).subscription!;
    expect(after.periodEnd > before.periodEnd).toBe(true);
    const invoices = (
      await http().get('/api/v1/subscriptions/mine/invoices').set(bearer(sara, saraOrg)).expect(200)
    ).body as { meta: { total: number } };
    expect(invoices.meta.total).toBe(2);
  });

  it('emails the payer an invoice their trial left, with no card to charge', async () => {
    const trial = (
      await http()
        .post('/api/v1/subscriptions/mine')
        .set(bearer(omar, omarOrg))
        .send({ plan: 'pro', interval: 'month' })
        .expect(201)
    ).body as Started;
    expect(trial).toMatchObject({ subscription: { status: 'trialing' }, invoice: null });
    const { trialEnd } = (await mine(omar, omarOrg)).subscription!;
    await app.get(SubscriptionsService).runDue(trialEnd!);
    expect(await mine(omar, omarOrg)).toMatchObject({
      subscription: { status: 'past_due' },
      openInvoice: { total: 14_900 },
      access: true,
    });
    const { emails } = await sent(app);
    const due = emails.find((e) => e.to === 'omar@example.com');
    expect(due?.subject).toBe(
      // The organization's Latin name is isolated, so it keeps its place in the Arabic line.
      'فاتورة اشتراك \u2068Omar Co\u2069 بانتظار الدفع',
    );
    expect(due?.text).toContain('http://localhost:5173/subscription');
  });

  it('opens a route only to a plan with its feature, after the sign-in is checked', async () => {
    await http().get('/api/v1/exports-probe').expect(401);
    // Signed in without a subscription: the plan is asked for, so the sign-in was read first.
    const none = await http().get('/api/v1/exports-probe').set(bearer(viewer)).expect(402);
    expect(code(none)).toBe('SUBSCRIPTION_REQUIRED');
    const basic = await http().get('/api/v1/exports-probe').set(bearer(sara, saraOrg)).expect(403);
    expect(code(basic)).toBe('PLAN_FEATURE_MISSING');
    // Pro opens it, its charge being tried again meanwhile.
    await http().get('/api/v1/exports-probe').set(bearer(omar, omarOrg)).expect(200);
  });

  it('cancels at the period’s end, takes it back, forgets the card', async () => {
    const leaving = await http()
      .post('/api/v1/subscriptions/mine/cancel')
      .set(bearer(sara, saraOrg))
      .send({})
      .expect(200);
    expect(leaving.body).toMatchObject({ cancelAtPeriodEnd: true, status: 'active' });
    await http().post('/api/v1/subscriptions/mine/resume').set(bearer(sara, saraOrg)).expect(200);
    const forgotten = await http()
      .delete('/api/v1/subscriptions/mine/card')
      .set(bearer(sara, saraOrg))
      .expect(200);
    expect(forgotten.body).toMatchObject({ card: null, cancelAtPeriodEnd: false });
    await http().post('/api/v1/subscriptions/mine/cancel').set(bearer(viewer)).send({}).expect(403);
    const none = await http()
      .post('/api/v1/subscriptions/mine/resume')
      .set(bearer(admin))
      .expect(404);
    expect(code(none)).toBe('NOT_FOUND');
  });

  it('lists every subscription and resolves invoices for those who run the app', async () => {
    await http().get('/api/v1/subscriptions').set(bearer(sara, saraOrg)).expect(403);
    const all = (
      await http().get('/api/v1/subscriptions?status=past_due').set(bearer(admin)).expect(200)
    ).body as { data: { plan: string }[]; meta: { total: number } };
    expect(all.meta.total).toBe(1);
    expect(all.data[0]!.plan).toBe('pro');
    await http().get('/api/v1/subscriptions?status=late').set(bearer(admin)).expect(400);

    const paid = (
      await http().get('/api/v1/subscriptions/mine/invoices').set(bearer(sara, saraOrg)).expect(200)
    ).body as { data: { id: string }[] };
    const notOpen = await http()
      .post(`/api/v1/subscriptions/invoices/${paid.data[0]!.id}/resolve`)
      .set(bearer(admin))
      .send({ outcome: 'paid' })
      .expect(409);
    expect(code(notOpen)).toBe('INVOICE_NOT_OPEN');
    await http()
      .post('/api/v1/subscriptions/invoices/00000000-0000-4000-8000-000000000000/resolve')
      .set(bearer(admin))
      .send({ outcome: 'paid' })
      .expect(404);
    await http()
      .post(`/api/v1/subscriptions/invoices/${paid.data[0]!.id}/resolve`)
      .set(bearer(admin))
      .send({ outcome: 'maybe' })
      .expect(400);
    await http()
      .post(`/api/v1/subscriptions/invoices/${paid.data[0]!.id}/resolve`)
      .set(bearer(sara, saraOrg))
      .send({ outcome: 'paid' })
      .expect(403);
  });
});
