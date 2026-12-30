import { Prisma } from '@prisma/client';
import type {
  StoredInvoice,
  StoredPayment,
  StoredSubscription,
  SubscriptionInvoiceReason,
  SubscriptionInvoiceStatus,
  SubscriptionPaymentKind,
  SubscriptionPaymentOutcome,
  SubscriptionStore,
} from '@rawasi/nest-subscriptions';
import type { PaymentReference, SavedCard } from '@rawasi/payments';
import type {
  Discount,
  Interval,
  InvoiceLine,
  PlanChoice,
  SubscriptionStatus,
} from '@rawasi/subscriptions';
import { toNumber, type Db } from './db';

type SubscriptionRow = Prisma.SubscriptionRowGetPayload<object>;
type InvoiceRow = Prisma.SubscriptionInvoiceRowGetPayload<object>;
type PaymentRow = Prisma.SubscriptionPaymentRowGetPayload<object>;

/** Civil dates (YYYY-MM-DD) live in DATE columns. */
const toDate = (day: string) => new Date(`${day}T00:00:00.000Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);
const optionalDate = (day: string | null) => (day === null ? null : toDate(day));
const optionalDay = (date: Date | null) => (date === null ? null : toDay(date));
const optionalJson = (value: unknown) =>
  value === null ? Prisma.DbNull : (value as Prisma.InputJsonValue);

const subscriptionData = (s: StoredSubscription) => ({
  plan: s.plan,
  interval: s.interval,
  quantity: s.quantity,
  status: s.status,
  anchor: toDate(s.anchor),
  periodStart: toDate(s.periodStart),
  periodEnd: toDate(s.periodEnd),
  trialEnd: optionalDate(s.trialEnd),
  cancelAtPeriodEnd: s.cancelAtPeriodEnd,
  endedOn: optionalDate(s.endedOn),
  failedAttempts: s.failedAttempts,
  retryOn: optionalDate(s.retryOn),
  pendingChange: optionalJson(s.pendingChange),
  discount: optionalJson(s.discount),
  card: optionalJson(s.card),
});

const toSubscription = (r: SubscriptionRow): StoredSubscription => ({
  id: r.id,
  subscriberId: r.subscriberId,
  plan: r.plan,
  interval: r.interval as Interval,
  quantity: r.quantity,
  status: r.status as SubscriptionStatus,
  anchor: toDay(r.anchor),
  periodStart: toDay(r.periodStart),
  periodEnd: toDay(r.periodEnd),
  trialEnd: optionalDay(r.trialEnd),
  cancelAtPeriodEnd: r.cancelAtPeriodEnd,
  endedOn: optionalDay(r.endedOn),
  failedAttempts: r.failedAttempts,
  retryOn: optionalDay(r.retryOn),
  pendingChange: r.pendingChange as unknown as PlanChoice | null,
  discount: r.discount as unknown as Discount | null,
  card: r.card as unknown as SavedCard | null,
  createdAt: r.createdAt,
});

const invoiceData = (i: StoredInvoice) => ({
  status: i.status,
  paymentId: i.paymentId,
  paymentReference: optionalJson(i.paymentReference),
  attempts: i.attempts,
  attention: i.attention,
  paidAt: i.paidAt,
});

const toInvoice = (r: InvoiceRow): StoredInvoice => ({
  id: r.id,
  subscriptionId: r.subscriptionId,
  subscriberId: r.subscriberId,
  reason: r.reason as SubscriptionInvoiceReason,
  lines: r.lines as unknown as InvoiceLine[],
  total: toNumber(r.total),
  vat: toNumber(r.vat),
  status: r.status as SubscriptionInvoiceStatus,
  paymentId: r.paymentId,
  paymentReference: r.paymentReference as PaymentReference | null,
  attempts: r.attempts,
  attention: r.attention,
  createdAt: r.createdAt,
  paidAt: r.paidAt,
});

const toPayment = (r: PaymentRow): StoredPayment => ({
  id: r.id,
  invoiceId: r.invoiceId,
  provider: r.provider,
  kind: r.kind as SubscriptionPaymentKind,
  outcome: r.outcome as SubscriptionPaymentOutcome,
  reference: r.reference as PaymentReference | null,
  createdAt: r.createdAt,
});

const newest = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

/**
 * Implements the subscriptions module's store (`@rawasi/nest-subscriptions`). Saves carry a version,
 * an invoice is settled only while it has the status it was read with, and each payment's outcome
 * is recorded once: so a webhook and the daily run can meet on the same subscription safely.
 */
export class PrismaSubscriptionStore implements SubscriptionStore {
  constructor(private readonly db: Db) {}

  async create(s: StoredSubscription): Promise<void> {
    await this.db.subscriptionRow.create({
      data: {
        id: s.id,
        subscriberId: s.subscriberId,
        createdAt: s.createdAt,
        ...subscriptionData(s),
      },
    });
  }

  async find(id: string) {
    const row = await this.db.subscriptionRow.findUnique({ where: { id } });
    return row ? { subscription: toSubscription(row), version: row.version } : null;
  }

  async findBySubscriber(subscriberId: string) {
    const row = await this.db.subscriptionRow.findFirst({
      where: { subscriberId },
      orderBy: newest,
    });
    return row ? { subscription: toSubscription(row), version: row.version } : null;
  }

  async save(s: StoredSubscription, expectedVersion: number): Promise<boolean> {
    const res = await this.db.subscriptionRow.updateMany({
      where: { id: s.id, version: expectedVersion },
      data: { ...subscriptionData(s), version: { increment: 1 } },
    });
    return res.count === 1;
  }

  async due(today: string, afterId: string | null, limit: number): Promise<StoredSubscription[]> {
    const day = toDate(today);
    const rows = await this.db.subscriptionRow.findMany({
      where: {
        ...(afterId ? { id: { gt: afterId } } : {}),
        OR: [
          { status: { in: ['active', 'trialing'] }, periodEnd: { lte: day } },
          { status: { in: ['active', 'past_due'] }, retryOn: { lte: day } },
        ],
      },
      orderBy: { id: 'asc' },
      take: limit,
    });
    return rows.map(toSubscription);
  }

  async list(q: { page: number; limit: number; status?: SubscriptionStatus }) {
    const where = q.status ? { status: q.status } : {};
    const [rows, total] = await Promise.all([
      this.db.subscriptionRow.findMany({
        where,
        orderBy: newest,
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.db.subscriptionRow.count({ where }),
    ]);
    return { data: rows.map(toSubscription), total };
  }

  async createInvoice(i: StoredInvoice): Promise<void> {
    await this.db.subscriptionInvoiceRow.create({
      data: {
        id: i.id,
        subscriptionId: i.subscriptionId,
        subscriberId: i.subscriberId,
        reason: i.reason,
        lines: i.lines as unknown as Prisma.InputJsonValue,
        total: BigInt(i.total),
        vat: BigInt(i.vat),
        createdAt: i.createdAt,
        ...invoiceData(i),
      },
    });
  }

  async findInvoice(id: string): Promise<StoredInvoice | null> {
    const row = await this.db.subscriptionInvoiceRow.findUnique({ where: { id } });
    return row ? toInvoice(row) : null;
  }

  async addPayment(p: StoredPayment): Promise<boolean> {
    const res = await this.db.subscriptionPaymentRow.createMany({
      data: [
        {
          id: p.id,
          invoiceId: p.invoiceId,
          provider: p.provider ?? null,
          kind: p.kind,
          outcome: p.outcome,
          reference: optionalJson(p.reference),
          createdAt: p.createdAt,
        },
      ],
      skipDuplicates: true,
    });
    return res.count === 1;
  }

  async findPayment(id: string): Promise<StoredPayment | null> {
    const row = await this.db.subscriptionPaymentRow.findUnique({ where: { id } });
    return row ? toPayment(row) : null;
  }

  async settlePayment(id: string, outcome: 'succeeded' | 'failed'): Promise<boolean> {
    const res = await this.db.subscriptionPaymentRow.updateMany({
      where: { id, outcome: 'pending' },
      data: { outcome },
    });
    return res.count === 1;
  }

  async openInvoice(subscriptionId: string): Promise<StoredInvoice | null> {
    const row = await this.db.subscriptionInvoiceRow.findFirst({
      where: { subscriptionId, status: 'open' },
      orderBy: newest,
    });
    return row ? toInvoice(row) : null;
  }

  async saveInvoice(i: StoredInvoice, expectedStatus: SubscriptionInvoiceStatus): Promise<boolean> {
    const res = await this.db.subscriptionInvoiceRow.updateMany({
      where: { id: i.id, status: expectedStatus },
      data: invoiceData(i),
    });
    return res.count === 1;
  }

  async invoices(subscriberId: string, q: { page: number; limit: number }) {
    const where = { subscriberId };
    const [rows, total] = await Promise.all([
      this.db.subscriptionInvoiceRow.findMany({
        where,
        orderBy: newest,
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.db.subscriptionInvoiceRow.count({ where }),
    ]);
    return { data: rows.map(toInvoice), total };
  }
}
