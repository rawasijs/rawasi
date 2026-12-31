import { Injectable } from '@nestjs/common';
import type { PaymentReference } from '@rawasi/payments';
import { uuid } from '../../database/engine';
import { nameSearch } from '../../database/name-search';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService, type Db } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import { REFUND_HOLDS, type LinkStatus, type RefundStatus } from './common/link';
import type {
  AttemptRow,
  GatewayRow,
  PayerHistory,
  IPaymentLinksRepository,
  LinkFilter,
  LinkRow,
  NewLink,
  Payment,
  RefundRow,
} from './interfaces/payment-links.repository.interface';

const named = { select: { id: true, name: true } } as const;
const withNames = { createdBy: named } satisfies Prisma.PaymentLinkInclude;
const withWho = { requestedBy: named } satisfies Prisma.PaymentLinkRefundInclude;

const texts = (value: Prisma.JsonValue | null): PaymentReference =>
  Object.fromEntries(
    Object.entries((value ?? {}) as object).filter(
      (e): e is [string, string] => typeof e[1] === 'string',
    ),
  );

const toLink = (r: Prisma.PaymentLinkGetPayload<{ include: typeof withNames }>): LinkRow => ({
  id: r.id,
  scopeId: r.scopeId,
  reference: r.reference,
  token: r.token,
  subjectType: r.subjectType,
  subjectId: r.subjectId,
  payerName: r.payerName,
  payerPhone: r.payerPhone,
  payerEmail: r.payerEmail,
  description: r.description,
  amount: r.amount,
  status: r.status as LinkStatus,
  payBy: r.payBy,
  paidAt: r.paidAt,
  paidVia: r.paidVia as LinkRow['paidVia'],
  paidNote: r.paidNote,
  provider: r.provider,
  providerPaymentId: r.providerPaymentId,
  providerReference: r.providerReference === null ? null : texts(r.providerReference),
  refundedAmount: r.refundedAmount,
  createdBy: r.createdBy,
  createdAt: r.createdAt,
});
const toAttempt = (r: Prisma.PaymentLinkAttemptGetPayload<object>): AttemptRow => ({
  ...r,
  reference: texts(r.reference),
  status: r.status as AttemptRow['status'],
});
const toRefund = ({
  requestedById: _,
  ...r
}: Prisma.PaymentLinkRefundGetPayload<{ include: typeof withWho }>): RefundRow => ({
  ...r,
  status: r.status as RefundStatus,
});

const listed = (scopeId: string, f: LinkFilter): Prisma.PaymentLinkWhereInput => ({
  scopeId,
  ...(f.status ? { status: f.status } : {}),
  ...(f.subject ? { subjectType: f.subject.type, subjectId: f.subject.id } : {}),
  AND: [
    ...(f.search ? [{ OR: nameSearch(f.search) }] : []),
    ...(f.without?.length
      ? [{ OR: [{ subjectType: null }, { subjectType: { notIn: [...f.without] } }] }]
      : []),
  ],
});

@Injectable()
export class PaymentLinksRepository implements IPaymentLinksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async page(scopeId: string, f: LinkFilter, p: { skip: number; take: number }) {
    const where = listed(scopeId, f);
    const [rows, total] = await Promise.all([
      this.prisma.paymentLink.findMany({
        where,
        include: withNames,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...p,
      }),
      this.prisma.paymentLink.count({ where }),
    ]);
    return { rows: rows.map(toLink), total };
  }

  async summary(scopeId: string, since: Date, without: readonly string[]) {
    const where = listed(scopeId, { without });
    const [pending, paid] = await Promise.all([
      this.prisma.paymentLink.aggregate({
        where: { ...where, status: 'pending' },
        _count: true,
        _sum: { amount: true },
      }),
      this.prisma.paymentLink.aggregate({
        where: { ...where, paidAt: { gte: since } },
        _count: true,
        _sum: { amount: true, refundedAmount: true },
      }),
    ]);
    return {
      pending: { count: pending._count, amount: pending._sum.amount ?? 0 },
      paid: {
        count: paid._count,
        amount: (paid._sum.amount ?? 0) - (paid._sum.refundedAmount ?? 0),
      },
    };
  }

  find(scopeId: string, id: string) {
    return this.one({ id, scopeId });
  }
  byId(id: string) {
    return this.one({ id });
  }
  byToken(token: string) {
    return this.one({ token });
  }
  openOf(key: string) {
    return this.one({ openOf: key });
  }
  latestOf(scopeId: string, subjectType: string, subjectId: string) {
    return this.one({ scopeId, subjectType, subjectId });
  }

  async create(link: NewLink, instead?: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Paid or cancelled since it was looked at: what is asked for changed.
        if (instead && !(await cancelled(tx, instead))) return null;
        return toLink(await tx.paymentLink.create({ data: link, include: withNames }));
      });
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      throw e;
    }
  }

  cancel(id: string) {
    return cancelled(this.prisma, id);
  }

  async addAttempt({ reference, ...a }: Omit<AttemptRow, 'id' | 'status' | 'createdAt'>) {
    const { id } = await this.prisma.paymentLinkAttempt.create({
      data: { ...a, reference },
      select: { id: true },
    });
    return id;
  }

  async attempts(linkId: string, take: number) {
    const rows = await this.prisma.paymentLinkAttempt.findMany({
      where: { linkId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
    return rows.map(toAttempt);
  }

  async attempt(id: string) {
    const row = await this.prisma.paymentLinkAttempt.findUnique({ where: { id } });
    return row && toAttempt(row);
  }

  async attemptOf(scopeId: string, provider: string, providerPaymentId: string) {
    const row = await this.prisma.paymentLinkAttempt.findFirst({
      where: { provider, providerPaymentId, link: { scopeId } },
    });
    return row && toAttempt(row);
  }

  pay(id: string, by: Payment, at: Date) {
    return this.prisma.$transaction(async (tx) => {
      // The condition is the database's: the payer's return and the webhook at once pay it once.
      // One cancelled while its payer was on the gateway's page is paid all the same.
      const { count } = await tx.paymentLink.updateMany({
        where: {
          id,
          status: { in: by.via === 'gateway' ? ['pending', 'cancelled'] : ['pending'] },
        },
        data: {
          ...{ status: 'paid', paidAt: at, paidVia: by.via },
          ...(by.via === 'manual'
            ? { paidNote: by.note }
            : {
                provider: by.provider,
                providerPaymentId: by.providerPaymentId,
                providerReference: by.reference,
              }),
        },
      });
      if (by.via === 'manual') return count === 1 ? 'paid' : 'nothing';
      const status = count === 1 ? 'paid' : 'extra';
      const attempt = await tx.paymentLinkAttempt.updateMany({
        where: { id: by.attemptId, status: 'open' },
        data: { status, reference: by.reference },
      });
      return attempt.count === 1 ? status : 'nothing';
    });
  }

  addRefund(linkId: string, r: { amount: number; reason: string; requestedById: string }) {
    return this.prisma.$transaction(async (tx) => {
      // Two at once: the second waits, and counts the first.
      await tx.$queryRaw`SELECT id FROM payment_links WHERE id = ${uuid(linkId)} FOR UPDATE`;
      const link = await tx.paymentLink.findUnique({
        where: { id: linkId },
        select: { amount: true, status: true },
      });
      const held = await tx.paymentLinkRefund.aggregate({
        where: { linkId, status: { in: REFUND_HOLDS } },
        _sum: { amount: true },
      });
      if (link?.status !== 'paid' || (held._sum.amount ?? 0) + r.amount > link.amount) return null;
      return toRefund(
        await tx.paymentLinkRefund.create({
          data: { linkId, status: 'waiting', ...r },
          include: withWho,
        }),
      );
    });
  }

  async refunds(linkId: string) {
    const rows = await this.prisma.paymentLinkRefund.findMany({
      where: { linkId },
      include: withWho,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toRefund);
  }

  async refund(id: string) {
    const row = await this.prisma.paymentLinkRefund.findUnique({
      where: { id },
      include: withWho,
    });
    return row && toRefund(row);
  }

  async dropRefund(id: string) {
    await this.prisma.paymentLinkRefund.deleteMany({ where: { id, status: 'waiting' } });
  }

  moveRefund(
    id: string,
    from: readonly RefundStatus[],
    to: RefundStatus,
    more: { problem?: string | null; at?: Date } = {},
  ) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.paymentLinkRefund.updateMany({
        where: { id, status: { in: [...from] } },
        data: {
          status: to,
          problem: more.problem?.slice(0, 500) ?? null,
          ...(more.at ? { settledAt: more.at } : {}),
        },
      });
      if (count === 0) return false;
      if (to !== 'done') return true;
      const { linkId, amount } = await tx.paymentLinkRefund.findUniqueOrThrow({ where: { id } });
      const link = await tx.paymentLink.update({
        where: { id: linkId },
        data: { refundedAmount: { increment: amount } },
        select: { amount: true, refundedAmount: true },
      });
      // All of it given back: the record may be asked for again.
      if (link.refundedAmount >= link.amount)
        await tx.paymentLink.update({
          where: { id: linkId },
          data: { status: 'refunded', openOf: null },
        });
      return true;
    });
  }

  async gateways(scopeId: string): Promise<GatewayRow[]> {
    const rows = await this.prisma.paymentLinkGateway.findMany({
      where: { scopeId },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((r) => ({
      ...{ provider: r.provider, values: texts(r.values), secret: r.secret },
      active: r.activeOf !== null,
    }));
  }

  async saveGateway(
    scopeId: string,
    { provider, ...g }: Omit<GatewayRow, 'active'>,
    beside: boolean,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const activeOf = beside ? `${scopeId}:${provider}` : scopeId;
      await tx.paymentLinkGateway.updateMany({ where: { activeOf }, data: { activeOf: null } });
      const data = { values: g.values, secret: g.secret, activeOf };
      const { count } = await tx.paymentLinkGateway.updateMany({
        where: { scopeId, provider },
        data,
      });
      if (count === 0) await tx.paymentLinkGateway.create({ data: { scopeId, provider, ...data } });
    });
  }

  async turnOff(scopeId: string, provider?: string) {
    await this.prisma.paymentLinkGateway.updateMany({
      where: { scopeId, ...(provider ? { provider } : {}) },
      data: { activeOf: null },
    });
  }

  async payerHistory(link: LinkRow): Promise<PayerHistory> {
    const by = [
      ...(link.payerPhone ? [{ payerPhone: link.payerPhone }] : []),
      ...(link.payerEmail ? [{ payerEmail: link.payerEmail }] : []),
    ];
    const where = { scopeId: link.scopeId, OR: by.length ? by : [{ id: link.id }] };
    const [all, paid] = await Promise.all([
      this.prisma.paymentLink.aggregate({ where, _min: { createdAt: true } }),
      this.prisma.paymentLink.aggregate({
        where: { ...where, status: 'paid' },
        _count: true,
        _min: { paidAt: true },
        _max: { paidAt: true },
      }),
    ]);
    return {
      ...{ since: all._min.createdAt ?? link.createdAt, paid: paid._count },
      ...{ firstPaidAt: paid._min.paidAt, lastPaidAt: paid._max.paidAt },
    };
  }

  async scopeName(_scopeId: string): Promise<string | null> {
    // rawasi:feature organizations
    if (_scopeId) {
      const row = await this.prisma.organization.findUnique({
        where: { id: _scopeId },
        select: { name: true },
      });
      return row?.name ?? null;
    }
    // rawasi:end organizations
    return Promise.resolve(null);
  }

  person(id: string) {
    return this.prisma.user.findFirst({
      where: { id, isActive: true },
      select: { id: true, email: true, locale: true },
    });
  }

  private async one(where: Prisma.PaymentLinkWhereInput) {
    const row = await this.prisma.paymentLink.findFirst({
      where,
      include: withNames,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return row && toLink(row);
  }
}

async function cancelled(db: Db, id: string): Promise<boolean> {
  const { count } = await db.paymentLink.updateMany({
    where: { id, status: 'pending' },
    data: { status: 'cancelled', openOf: null },
  });
  return count === 1;
}
