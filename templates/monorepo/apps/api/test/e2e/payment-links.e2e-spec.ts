import type { INestApplication } from '@nestjs/common';
import {
  PaymentError,
  type CreatePaymentInput,
  type PaymentEvent,
  type PaymentProvider,
  type PaymentSession,
  type RefundInput,
  type RefundResult,
} from '@rawasi/payments';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SCOPE } from '../../src/common/access';
import { PrismaClient } from '../../src/generated/prisma';
// rawasi:feature approvals
import { REFUND_APPROVAL } from '../../src/modules/payment-links/payment-refunds.service';
// rawasi:end approvals
import {
  PAYMENT_LINKS,
  type IPaymentLinks,
  type PaymentAsked,
} from '../../src/modules/payment-links/interfaces/payment-links.interface';
import { CHECK_PAYMENT } from '../../src/modules/payment-links/jobs/payment-links.jobs';
import { PROVIDER_FROM } from '../../src/modules/payment-links/payment-gateways.service';
import {
  addPerson,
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

const URL = '/api/v1/payment-links';
interface Link {
  id: string;
  reference: string;
  url: string;
  status: string;
  amount: number;
  refundedAmount: number;
  refundable: number;
  expired: boolean;
  paidVia: string | null;
  provider: string | null;
  refunds: { id: string; amount: number; status: string; problem: string | null }[];
  extra: { providerPaymentId: string }[];
  record: { label: string; page: string } | null;
}

/** A gateway that does as it is told, and remembers what it was asked. */
class StandIn implements PaymentProvider {
  constructor(readonly provider = 'tap') {}
  /** What it was asked for, last. */
  asked: CreatePaymentInput | null = null;
  /** It has no page of its own: a form instead (HyperPay). */
  form = false;
  /** What its next page answers with. */
  decline: PaymentError | null = null;
  outcomes = new Map<string, PaymentEvent['outcome']>();
  amounts = new Map<string, number>();
  refunds: RefundInput[] = [];
  /** What its next refund answers with. */
  refuse: PaymentError | null = null;
  private made = 0;

  createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    const { amount } = input;
    this.asked = input;
    const { decline } = this;
    this.decline = null;
    if (decline) return Promise.reject(decline);
    const id = `chg_${++this.made}_${Date.now()}`;
    this.outcomes.set(id, 'pending');
    this.amounts.set(id, amount);
    if (this.form)
      return Promise.resolve({
        ...{ id, reference: { method: input.method! } },
        widget: {
          scriptUrl: `https://eu-test.oppwa.com/v1/paymentWidgets.js?checkoutId=${id}`,
          ...{ integrity: 'sha384-abc', brands: 'MADA' },
        },
      });
    return Promise.resolve({ id, reference: { id }, redirectUrl: `https://gateway.test/${id}` });
  }
  lookup(paymentId: string): Promise<PaymentEvent> {
    const outcome = this.outcomes.get(paymentId) ?? 'failed';
    return Promise.resolve({
      ...{ eventId: `${paymentId}:${outcome}`, eventType: outcome, paymentId, outcome },
      ...{ amount: this.amounts.get(paymentId), currency: 'SAR' },
      ...{ reference: { id: paymentId, charge: 'c1' }, payload: {} },
    });
  }
  refund(input: RefundInput): Promise<RefundResult> {
    this.refunds.push(input);
    const { refuse } = this;
    this.refuse = null;
    return refuse
      ? Promise.reject(refuse)
      : Promise.resolve({ id: `re_${input.refundReference}`, status: 'succeeded' });
  }
  verifyWebhook(body: Buffer | string, headers: Record<string, string | string[] | undefined>) {
    if (headers.hashstring !== 'good') return Promise.resolve(null);
    return this.lookup((JSON.parse(body.toString()) as { id: string }).id);
  }
}

/** Amounts asked of customers: paid once, on the gateway's word alone, and given back once. */
describe('payment links', () => {
  const prisma = new PrismaClient();
  const gateway = new StandIn();
  const others = new Map(['hyperpay', 'tabby', 'tamara'].map((n) => [n, new StandIn(n)]));
  let app: INestApplication<App>;
  let admin: string;
  const http = () => request(app.getHttpServer());
  const as = (token = admin) => bearer(token);
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const scope = [
    // rawasi:feature organizations
    TEST_ORGANIZATION_ID,
    // rawasi:end organizations
    DEFAULT_SCOPE,
  ][0]!;

  const ask = async (more: Record<string, unknown> = {}) =>
    (
      await http()
        .post(URL)
        .set(as())
        .send({ payerName: 'سارة العتيبي', description: 'دفعة أولى', amount: 150_000, ...more })
        .expect(201)
    ).body as Link;
  const get = async (id: string) =>
    (await http().get(`${URL}/${id}`).set(as()).expect(200)).body as Link;
  const post = (path: string, body: object = {}, token = admin) =>
    http().post(`${URL}/${path}`).set(as(token)).send(body);
  const payPath = (link: Link) => `pay/${link.url.split('/').at(-1)!}`;
  /** Its payer opens the gateway's page: the id the gateway knows it by. */
  const open = async (link: Link) => {
    const res = await http()
      .post(`${URL}/${payPath(link)}/checkout`)
      .expect(200);
    // In tests what is asked later is asked at once: done with before the payer pays.
    await sent(app);
    return (res.body as { redirectUrl: string }).redirectUrl.split('/').at(-1)!;
  };
  const back = async (link: Link) =>
    (
      await http()
        .post(`${URL}/${payPath(link)}/confirm`)
        .expect(200)
    ).body as { status: string };
  const paid = async (more: Record<string, unknown> = {}) => {
    const link = await ask(more);
    gateway.outcomes.set(await open(link), 'succeeded');
    expect((await back(link)).status).toBe('paid');
    return link;
  };
  const mails = async (to: string) => (await sent(app)).emails.filter((m) => m.to === to);

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp((b) =>
      b.overrideProvider(PROVIDER_FROM).useValue((name: string) => others.get(name) ?? gateway),
    );
    admin = await tokenFor(app, prisma, 'admin@example.com');
  });
  beforeEach(async () => {
    gateway.refunds = [];
    await http()
      .put(`${URL}/settings`)
      .set(as())
      .send({ provider: 'tap', values: { secretKey: 'sk_live_abcd1234' } })
      .expect(200);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('keeps the gateway’s key sealed, and shows only its end', async () => {
    const settings = await http().get(`${URL}/settings`).set(as()).expect(200);
    const tap = (
      settings.body as { providers: { name: string; fields: { value: string | null }[] }[] }
    ).providers.find((p) => p.name === 'tap')!;
    expect(settings.body).toMatchObject({ provider: 'tap' });
    expect(tap.fields[0]!.value).toBe('…1234');
    const rows = await prisma.paymentLinkGateway.findMany();
    expect(JSON.stringify(rows)).not.toContain('sk_live');
    // Left empty, it stays; another gateway needs its own.
    await http().put(`${URL}/settings`).set(as()).send({ provider: 'tap' }).expect(200);
    const bad = await http().put(`${URL}/settings`).set(as()).send({ provider: 'paytabs' });
    expect(bad.status).toBe(400);
  });

  it('is asked for, sent, paid on the gateway’s word, and told to both sides', async () => {
    const link = await ask({ payerEmail: 'Sara@Example.com', payerPhone: '0551234567' });
    expect(link).toMatchObject({ status: 'pending', refundable: 0, expired: false });
    expect(link.url).toMatch(/\/pay\/[A-Za-z0-9_-]{32}$/);
    await post(`${link.id}/send`, { channels: ['email', 'sms'] }).expect(204);
    expect((await mails('sara@example.com'))[0]!.text).toContain(link.url);
    expect((await sent(app)).sms.at(-1)!.body).toContain(link.url);

    const page = await http()
      .get(`${URL}/${payPath(link)}`)
      .expect(200);
    expect(page.body).toMatchObject({ amount: 150_000, online: true, status: 'pending' });
    expect(page.body).not.toHaveProperty('payerPhone');
    const id = await open(link);
    // Coming back proves nothing.
    expect((await back(link)).status).toBe('pending');
    gateway.outcomes.set(id, 'succeeded');
    expect((await back(link)).status).toBe('paid');
    expect(await get(link.id)).toMatchObject({
      ...{ status: 'paid', paidVia: 'gateway', provider: 'tap', refundable: 150_000 },
    });
    expect((await mails('sara@example.com')).at(-1)!.subject).toContain('استلمنا دفعتك');
    expect((await mails('admin@example.com')).at(-1)!.subject).toMatch(/سارة العتيبي/);
    const again = await http()
      .post(`${URL}/${payPath(link)}/checkout`)
      .expect(409);
    expect(code(again)).toBe('PAYMENT_LINK_NOT_PENDING');
  });

  it('is paid by the webhook too: once, and only by the gateway', async () => {
    const link = await ask({ payerEmail: 'once@example.com' });
    const id = await open(link);
    gateway.outcomes.set(id, 'succeeded');
    const hook = (sign: string) =>
      http().post(`${URL}/webhook/${scope}`).set('hashstring', sign).send({ id });
    await hook('forged').expect(401);
    expect((await get(link.id)).status).toBe('pending');
    await Promise.all([hook('good').expect(200), hook('good').expect(200), back(link)]);
    expect((await get(link.id)).status).toBe('paid');
    expect((await get(link.id)).extra).toEqual([]);
    expect(await mails('once@example.com')).toHaveLength(1);
  });

  it('asks the gateway a while after, for a payer who never came back', async () => {
    const link = await ask();
    const id = await open(link);
    gateway.outcomes.set(id, 'succeeded');
    const attempt = await prisma.paymentLinkAttempt.findFirstOrThrow({
      where: { providerPaymentId: id },
    });
    await app.get<JobQueue>(JOB_QUEUE).enqueue(CHECK_PAYMENT, { attemptId: attempt.id });
    await sent(app);
    expect((await get(link.id)).status).toBe('paid');
  });

  it('does not count another amount than the one asked', async () => {
    const link = await ask();
    const id = await open(link);
    gateway.amounts.set(id, 100);
    gateway.outcomes.set(id, 'succeeded');
    expect((await back(link)).status).toBe('pending');
  });

  it('tells of a link paid twice, on two pages opened for it', async () => {
    const link = await ask();
    const [first, second] = [await open(link), await open(link)];
    gateway.outcomes.set(first, 'succeeded');
    await back(link);
    gateway.outcomes.set(second, 'succeeded');
    await http()
      .post(`${URL}/webhook/${scope}`)
      .set('hashstring', 'good')
      .send({ id: second })
      .expect(200);
    expect((await get(link.id)).extra).toEqual([{ provider: 'tap', providerPaymentId: second }]);
    expect((await mails('admin@example.com')).at(-1)!.subject).toContain(link.reference);
  });

  it('is not paid past its last day, nor once cancelled, nor without a gateway', async () => {
    await post('', { payerName: 'س', description: 'ص', amount: 500, payBy: '2020-01-01' }).expect(
      400,
    );
    const late = await ask({ payBy: '2090-01-01' });
    await prisma.paymentLink.update({
      where: { id: late.id },
      data: { payBy: new Date('2020-01-01') },
    });
    expect((await get(late.id)).expired).toBe(true);
    expect(code(await http().post(`${URL}/${payPath(late)}/checkout`))).toBe(
      'PAYMENT_LINK_EXPIRED',
    );
    const link = await ask();
    const id = await open(link);
    await post(`${link.id}/cancel`).expect(200);
    await post(`${link.id}/cancel`).expect(409);
    expect(code(await http().post(`${URL}/${payPath(link)}/checkout`))).toBe(
      'PAYMENT_LINK_NOT_PENDING',
    );
    // Whoever was on the gateway's page and paid all the same: their money is not lost sight of.
    gateway.outcomes.set(id, 'succeeded');
    expect((await back(link)).status).toBe('paid');

    const other = await ask();
    await http().delete(`${URL}/settings`).set(as()).expect(200);
    const off = await http().post(`${URL}/${payPath(other)}/checkout`);
    expect([off.status, code(off)]).toEqual([503, 'PAYMENT_GATEWAY_OFF']);
    // What was taken before is still given back there.
    await post(`${link.id}/refunds`, { reason: 'أُلغي' }).expect(200);
    expect(gateway.refunds).toHaveLength(1);
  });

  const putOn = (provider: string, values: Record<string, string>) =>
    http().put(`${URL}/settings`).set(as()).send({ provider, values }).expect(200);
  const start = (link: Link, body: object) =>
    http()
      .post(`${URL}/${payPath(link)}/checkout`)
      .send(body);

  it('is split by those set beside the gateway, once the payer says what they need', async () => {
    const [tabby, tamara] = [others.get('tabby')!, others.get('tamara')!];
    await putOn('tabby', { secretKey: 'sk_1', merchantCode: 'shop', category: 'Services' });
    const settings = await putOn('tamara', { apiToken: 't' });
    const on = (body: unknown) =>
      (body as { providers: { name: string; on: boolean }[] }).providers
        .filter((p) => p.on)
        .map((p) => p.name);
    expect(settings.body).toMatchObject({ provider: 'tap' });
    expect(on(settings.body)).toEqual(['tap', 'tabby', 'tamara']);

    const link = await ask({ payerPhone: '0551110001' });
    const page = await http()
      .get(`${URL}/${payPath(link)}`)
      .expect(200);
    expect((page.body as { ways: unknown }).ways).toEqual([
      { way: 'online', needs: [] },
      { way: 'tabby', needs: ['email', 'city', 'street', 'postcode'] },
      { way: 'tamara', needs: [] },
    ]);
    const lacking = await start(link, { way: 'tabby', email: 'a@example.com' }).expect(400);
    expect((lacking.body as ErrorBody).errors.map((e) => e.field)).toEqual([
      ...['city', 'street', 'postcode'],
    ]);
    const all = {
      ...{ way: 'tabby', email: 'a@example.com', phone: '0559999999' },
      ...{ city: 'الرياض', street: 'العليا', postcode: '12345' },
    };
    tabby.decline = new PaymentError('PAYMENT_DECLINED', 'tabby', 'not this one');
    const declined = await start(link, all).expect(409);
    expect(code(declined)).toBe('PAYMENT_WAY_DECLINED');
    await start(link, all).expect(200);
    await sent(app);
    // The link's own word of its payer stands; a stranger's does not take its place.
    expect(tabby.asked).toMatchObject({
      customer: { phone: '+966551110001', email: 'a@example.com' },
      shipping: { city: 'الرياض', postcode: '12345' },
      items: [{ quantity: 1, unitAmount: 150_000, category: 'Services' }],
      history: { paidOrders: 0 },
    });
    tabby.outcomes.set([...tabby.outcomes.keys()].at(-1)!, 'succeeded');
    expect((await back(link)).status).toBe('paid');
    await post(`${link.id}/refunds`, { reason: 'أُلغي', amount: 100 }).expect(200);
    expect(tabby.refunds).toHaveLength(1);

    // What they paid before is said the next time.
    await start(await ask({ payerPhone: '0551110001' }), { way: 'tamara' }).expect(200);
    expect(tamara.asked!.history).toMatchObject({ paidOrders: 1 });
    expect(tamara.asked!.history!.lastPaidAt).toBeDefined();

    // Turned off alone, the rest as it was; one that is off is no way to pay.
    const left = await http().delete(`${URL}/settings?provider=tabby`).set(as()).expect(200);
    expect(on(left.body)).toEqual(['tap', 'tamara']);
    expect(code(await start(await ask(), all))).toBe('PAYMENT_GATEWAY_OFF');
    await http().delete(`${URL}/settings`).set(as()).expect(200);
    expect(on((await http().get(`${URL}/settings`).set(as())).body)).toEqual([]);
  });

  it('is paid on a form of the gateway’s, on a page of the API’s', async () => {
    const hyperpay = others.get('hyperpay')!;
    hyperpay.form = true;
    const none = await http()
      .put(`${URL}/settings`)
      .set(as())
      .send({ provider: 'hyperpay', values: { accessToken: 'k' } })
      .expect(400);
    expect((none.body as ErrorBody).errors[0]!.field).toBe('madaEntity');
    const entity = '8a8294174b7ecb28014b9699220015ca';
    const set = await putOn('hyperpay', { accessToken: 'k', madaEntity: entity });
    // It takes the other's place: one at a time.
    expect(set.body).toMatchObject({ provider: 'hyperpay' });
    const link = await ask();
    const res = await start(link, {}).expect(200);
    await sent(app);
    expect(hyperpay.asked!.method).toBe('mada');
    const to = new globalThis.URL((res.body as { redirectUrl: string }).redirectUrl).pathname;
    const page = await http().get(to).expect(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.headers['content-security-policy']).toContain('https://eu-test.oppwa.com');
    expect(page.text).toContain('class="paymentWidgets" data-brands="MADA"');
    // Another link's form is not this one's.
    const other = await ask();
    const elsewhere = `${URL}/${payPath(other)}/card/${to.split('/').at(-1)!}`;
    expect((await http().get(elsewhere).expect(303)).headers.location).toBe(other.url);
    hyperpay.outcomes.set([...hyperpay.outcomes.keys()].at(-1)!, 'succeeded');
    expect((await back(link)).status).toBe('paid');
    expect((await http().get(to).expect(303)).headers.location).toBe(link.url);
  });

  it('gives back what was paid, never more, however many ask at once', async () => {
    const link = await paid({ payerEmail: 'back@example.com' });
    const asked = await Promise.all(
      [1, 2, 3].map(() => post(`${link.id}/refunds`, { amount: 60_000, reason: 'فرق' })),
    );
    expect(asked.map((r) => r.status).sort()).toEqual([200, 200, 409]);
    expect(gateway.refunds).toHaveLength(2);
    expect(gateway.refunds[0]!.reference).toEqual(expect.objectContaining({ charge: 'c1' }));
    expect(await get(link.id)).toMatchObject({ refundedAmount: 120_000, refundable: 30_000 });
    expect((await mails('back@example.com')).at(-1)!.subject).toContain('أُعيد لك');
    // What is left of it, when no amount is said.
    const rest = await post(`${link.id}/refunds`, { reason: 'الباقي' }).expect(200);
    expect(rest.body).toMatchObject({ status: 'refunded', refundedAmount: 150_000, refundable: 0 });
  });

  it('never sends again by itself a refund whose answer was lost', async () => {
    const link = await paid();
    const refund = async (refuse: PaymentError | null) => {
      gateway.refuse = refuse;
      const res = await post(`${link.id}/refunds`, { amount: 10_000, reason: 'خطأ' }).expect(200);
      return (res.body as Link).refunds[0]!;
    };
    const lost = await refund(new PaymentError('REFUND_OUTCOME_UNKNOWN', 'tap', 'no answer'));
    expect(lost.status).toBe('unknown');
    await post(`${link.id}/refunds/${lost.id}/send`).expect(409);
    const seen = await post(`${link.id}/refunds/${lost.id}/settle`, { outcome: 'done' });
    expect(seen.body).toMatchObject({ refundedAmount: 10_000, refundable: 140_000 });
    await post(`${link.id}/refunds/${lost.id}/settle`, { outcome: 'failed' }).expect(409);

    // The gateway never got it: sent again by the same number.
    const unsent = await refund(new PaymentError('PAYMENT_PROVIDER_UNREACHABLE', 'tap', 'down'));
    expect(unsent.status).toBe('unsent');
    const again = await post(`${link.id}/refunds/${unsent.id}/send`).expect(200);
    expect(again.body).toMatchObject({ refundedAmount: 20_000 });
    expect(new Set(gateway.refunds.slice(-2).map((r) => r.refundReference))).toEqual(
      new Set([unsent.id]),
    );
    // Refused: its money may be asked for again.
    const refused = await refund(new PaymentError('REFUND_FAILED', 'tap', 'too old'));
    expect(refused).toMatchObject({ status: 'failed', problem: 'too old' });
    expect((await get(link.id)).refundable).toBe(130_000);
  });
  // rawasi:feature approvals

  it('waits for whoever approves refunds, where the team set who does', async () => {
    const made = await http()
      .post('/api/v1/approvals/types')
      .set(as())
      .send({
        ...{ name: 'استرجاع', kind: REFUND_APPROVAL },
        steps: [
          {
            name: 'المالية',
            approvers: [{ type: 'user', id: (await approver()).id }],
            above: 50_000,
          },
        ],
      })
      .expect(201);
    const link = await paid();
    // Under the amount it needs nobody.
    await post(`${link.id}/refunds`, { amount: 10_000, reason: 'فرق' }).expect(200);
    expect(gateway.refunds).toHaveLength(1);
    const decide = async (decision: string) => {
      const res = await post(`${link.id}/refunds`, { amount: 60_000, reason: 'أُلغي' }).expect(200);
      expect((res.body as Link).refunds[0]!.status).toBe('waiting');
      const { token } = await approver();
      const list = await http().get('/api/v1/approvals/requests?scope=waiting').set(as(token));
      const [first] = (list.body as { data: { id: string; amount: number }[] }).data;
      expect(first!.amount).toBe(60_000);
      await http()
        .post(`/api/v1/approvals/requests/${first!.id}/decision`)
        .set(as(token))
        .send({ decision, comment: 'رأيي' })
        .expect(200);
      await sent(app);
      return (await get(link.id)).refunds[0]!.status;
    };
    expect(await decide('reject')).toBe('refused');
    expect(gateway.refunds).toHaveLength(1);
    expect(await decide('approve')).toBe('done');
    expect(gateway.refunds).toHaveLength(2);
    expect((await get(link.id)).refundable).toBe(80_000);
    await http()
      .delete(`/api/v1/approvals/types/${(made.body as { id: string }).id}`)
      .set(as())
      .expect(204);
  });
  const approver = async () => {
    const email = 'finance@example.com';
    const there = await prisma.user.findUnique({ where: { email } });
    const id =
      there?.id ??
      (await addPerson(prisma, email, await roleWith(['approvals:view', 'approvals:create']))).id;
    return { id, token: await tokenFor(app, prisma, email) };
  };
  // rawasi:end approvals

  /** A role with these keys: the organization's, or the staff's without organizations. */
  const roleWith = async (permissions: string[]) => {
    const name = `role-${permissions.join('-')}`.slice(0, 60);
    // rawasi:feature organizations
    if (scope === TEST_ORGANIZATION_ID) {
      const { id } = await prisma.organizationRole.create({
        data: { organizationId: scope, name, permissions },
      });
      return { roleId: id };
    }
    // rawasi:end organizations
    return { staffRoleId: (await prisma.role.create({ data: { name, permissions } })).id };
  };

  it('writes down a transfer, and what is given back of it', async () => {
    const link = await ask();
    await post(`${link.id}/mark-paid`, {}).expect(400);
    const done = await post(`${link.id}/mark-paid`, { note: 'حوالة' }).expect(200);
    expect(done.body).toMatchObject({ status: 'paid', paidVia: 'manual', paidNote: 'حوالة' });
    await post(`${link.id}/mark-paid`, { note: 'ثانية' }).expect(409);
    const given = await post(`${link.id}/refunds`, { reason: 'أُعيدت نقدًا' }).expect(200);
    expect(given.body).toMatchObject({ status: 'refunded' });
    expect(gateway.refunds).toHaveLength(0);
  });

  it('is asked for a module’s record: one link at a time, for what it comes to', async () => {
    const links = app.get<IPaymentLinks>(PAYMENT_LINKS);
    const booking: PaymentAsked = { payerName: 'نورة', description: 'حجز 12', amount: 40_000 };
    const told: string[] = [];
    links.kind('test-bookings', {
      label: { ar: 'حجز', en: 'Booking' },
      permission: 'members:view',
      page: (id) => `/bookings/${id}`,
      read: ({ subjectId }) => Promise.resolve(subjectId === '12' ? booking : null),
      paid: ({ subjectId, amount }) => {
        told.push(`paid ${subjectId} ${amount}`);
        return Promise.resolve();
      },
      refunded: ({ amount }) => {
        told.push(`refunded ${amount}`);
        return Promise.resolve();
      },
    });
    const forRecord = (subjectId: string, token = admin) =>
      post('records', { subjectType: 'test-bookings', subjectId }, token);
    expect(code(await forRecord('13'))).toBe('PAYMENT_LINK_NOTHING');
    const both = await Promise.all([forRecord('12'), forRecord('12')]);
    const [one, two] = both.map((r) => r.body as Link);
    expect(one!.id).toBe(two!.id);
    expect(one).toMatchObject({ amount: 40_000, record: { page: '/bookings/12' } });
    // What it comes to changed: the old link takes no money.
    booking.amount = 45_000;
    const now = (await forRecord('12').expect(200)).body as Link;
    expect((await get(one!.id)).status).toBe('cancelled');
    gateway.outcomes.set(await open(now), 'succeeded');
    await back(now);
    await sent(app);
    expect(told).toEqual(['paid 12 45000']);
    expect(code(await forRecord('12'))).toBe('PAYMENT_LINK_PAID');
    expect(await links.stateOf(scope, 'test-bookings', '12')).toEqual({
      ...{ id: now.id, status: 'paid' },
    });
    const its = await http()
      .get(`${URL}?subjectType=test-bookings&subjectId=12`)
      .set(as())
      .expect(200);
    expect((its.body as { data: unknown[] }).data).toHaveLength(2);
    await post(`${now.id}/refunds`, { reason: 'أُلغي' }).expect(200);
    await sent(app);
    expect(told.at(-1)).toBe('refunded 45000');
    // All of it given back, it may be asked for again.
    expect(((await forRecord('12').expect(200)).body as Link).status).toBe('pending');

    // Whoever may not see bookings sees none of their links.
    await addPerson(
      prisma,
      'clerk@example.com',
      await roleWith(['payment-links:view', 'payment-links:create']),
    );
    const clerk = await tokenFor(app, prisma, 'clerk@example.com');
    await forRecord('12', clerk).expect(403);
    await http().get(`${URL}/${now.id}`).set(as(clerk)).expect(404);
    const list = await http().get(`${URL}?search=نورة`).set(as(clerk)).expect(200);
    expect((list.body as { data: unknown[] }).data).toEqual([]);
    await post(`${now.id}/refunds`, { reason: 'x' }, clerk).expect(403);
  });

  it('is found by a name in either language, a number, or its reference; and added up', async () => {
    const link = await ask({ payerName: 'خالد الشمري', payerPhone: '0559876543' });
    for (const search of ['Khaled', 'خالد', link.reference, '559876543']) {
      const res = await http().get(URL).query({ search }).set(as()).expect(200);
      expect((res.body as { data: Link[] }).data.map((l) => l.id)).toContain(link.id);
    }
    const before = (await http().get(`${URL}/summary`).set(as()).expect(200)).body as {
      pending: { count: number };
      paid: { amount: number };
    };
    await post(`${link.id}/mark-paid`, { note: 'نقدًا' }).expect(200);
    const after = (await http().get(`${URL}/summary`).set(as()).expect(200)).body as typeof before;
    expect(after.pending.count).toBe(before.pending.count - 1);
    expect(after.paid.amount).toBe(before.paid.amount + 150_000);
  });

  it('says nothing of a link nobody has', async () => {
    await http()
      .get(`${URL}/pay/${'x'.repeat(32)}`)
      .expect(404);
    await http().get(`${URL}/pay/short`).expect(404);
    await http().get(URL).expect(401);
    await http().post(`${URL}/webhook/nowhere`).send({}).expect(401);
  });
  // rawasi:feature invoicing

  it('is asked for an issued invoice, never for a draft', async () => {
    const draft = await http()
      .post('/api/v1/invoicing/invoices')
      .set(as())
      .send({
        buyer: { name: 'شركة الأفق', email: 'buyer@example.com' },
        lines: [{ name: 'تصميم', quantity: 1, unitPrice: 100_000 }],
      });
    expect(draft.status, JSON.stringify(draft.body)).toBe(201);
    const { id } = draft.body as { id: string };
    const asked = () => post('records', { subjectType: 'invoicing-invoices', subjectId: id });
    expect(code(await asked())).toBe('PAYMENT_LINK_NOTHING');
    await prisma.invoicingInvoice.update({
      where: { id },
      data: { status: 'issued', number: 'INV-2027-000900' },
    });
    const link = (await asked().expect(200)).body as Link;
    expect(link).toMatchObject({
      ...{ amount: 115_000, record: { page: `/invoicing/${id}` } },
      description: 'فاتورة INV-2027-000900',
    });
  });
  // rawasi:end invoicing
  // rawasi:feature organizations

  it('is each organization’s own, its gateway too', async () => {
    const link = await ask();
    const theirs = bearer(admin, OTHER_ORGANIZATION_ID);
    await prisma.membership.create({
      data: {
        organizationId: OTHER_ORGANIZATION_ID,
        userId: (await prisma.user.findUniqueOrThrow({ where: { email: 'admin@example.com' } })).id,
        roleId: (
          await prisma.organizationRole.findFirstOrThrow({
            where: { organizationId: OTHER_ORGANIZATION_ID, isOwner: true },
          })
        ).id,
      },
    });
    await http().get(`${URL}/${link.id}`).set(theirs).expect(404);
    const settings = await http().get(`${URL}/settings`).set(theirs).expect(200);
    expect(settings.body).toMatchObject({ provider: null });
    // One organization's webhook says nothing of another's payment.
    const id = await open(link);
    gateway.outcomes.set(id, 'succeeded');
    await http()
      .put(`${URL}/settings`)
      .set(theirs)
      .send({ provider: 'tap', values: { secretKey: 'sk_live_other' } })
      .expect(200);
    await http()
      .post(`${URL}/webhook/${OTHER_ORGANIZATION_ID}`)
      .set('hashstring', 'good')
      .send({ id })
      .expect(200);
    expect((await get(link.id)).status).toBe('pending');
  });
  // rawasi:end organizations
});
