import type { DataSource, EntityManager } from 'typeorm';
import { In } from 'typeorm';
import {
  trialBalance,
  validateEntry,
  type AccountType,
  type JournalLine,
} from '@rawasi/accounting';
import type { ApprovalRequest, ApprovalStatus, ApprovalStep, Decision } from '@rawasi/approvals';
import { formatSequence } from '@rawasi/shared';
import type { ApprovalStore } from '@rawasi/nest-approvals';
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
import type { ConversationSummary, StoredMessage, WhatsAppStore } from '@rawasi/nest-whatsapp';
import type { Delivery, SendResult, WebhookStore } from '@rawasi/webhooks';
import { isNewerStatus, type InboundMessage, type InboundStatus } from '@rawasi/whatsapp';
import {
  asJson,
  ApprovalRequestEntity,
  JournalEntryEntity,
  JournalLineEntity,
  LedgerAccountEntity,
  SubscriptionEntity,
  SubscriptionInvoiceEntity,
  SubscriptionPaymentEntity,
  WebhookDeliveryEntity,
  WebhookEndpointEntity,
  WhatsAppMessageEntity,
} from '../entities';

export class TypeOrmWebhookStore implements WebhookStore {
  constructor(
    private readonly ds: DataSource,
    private readonly openSecret: (sealed: string, endpointId: string) => string,
  ) {}

  async enqueue(event: string, data: unknown, scopeId: string | null, now: Date): Promise<number> {
    const q = this.ds
      .getRepository(WebhookEndpointEntity)
      .createQueryBuilder('e')
      .select('e.id', 'id')
      .where('e.paused = false AND :event = ANY(e.events)', { event });
    if (scopeId) q.andWhere('(e.scope_id = :scopeId OR e.scope_id IS NULL)', { scopeId });
    const endpoints = await q.getRawMany<{ id: string }>();
    if (endpoints.length === 0) return 0;
    await this.ds.manager.insert(
      WebhookDeliveryEntity,
      endpoints.map((e) => ({
        endpointId: e.id,
        event,
        data: asJson(data) ?? {},
        scopeId,
        nextAttemptAt: now,
      })),
    );
    return endpoints.length;
  }

  async findDue(now: Date, limit: number): Promise<Delivery[]> {
    const rows = await this.ds
      .getRepository(WebhookDeliveryEntity)
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.endpoint', 'e')
      .where("d.status = 'retrying' AND d.next_attempt_at <= :now AND e.paused = false", { now })
      .orderBy('d.nextAttemptAt', 'ASC')
      .addOrderBy('d.id', 'ASC')
      .take(limit)
      .getMany();
    return rows.map((r) => ({
      id: r.id,
      endpointId: r.endpointId,
      url: r.endpoint.url,
      secret: this.openSecret(r.endpoint.secretSealed, r.endpointId),
      event: r.event,
      data: r.data,
      ...(r.scopeId ? { scopeId: r.scopeId } : {}),
      createdAt: r.createdAt,
      attempts: r.attempts,
    }));
  }

  async recordAttempt(
    id: string,
    result: SendResult,
    next: {
      attempts: number;
      nextAttemptAt: Date | null;
      status: 'delivered' | 'retrying' | 'failed';
    },
  ): Promise<void> {
    await this.ds.manager.update(
      WebhookDeliveryEntity,
      { id },
      {
        ...next,
        lastStatusCode: result.status,
        lastError: result.error ?? null,
        durationMs: result.durationMs,
      },
    );
  }

  async recordEndpointResult(endpointId: string, ok: boolean): Promise<number> {
    const [rows] = await this.ds.query<[{ consecutive_failures: number }[], number]>(
      ok
        ? `UPDATE webhook_endpoints SET consecutive_failures = 0 WHERE id = $1 RETURNING consecutive_failures`
        : `UPDATE webhook_endpoints SET consecutive_failures = consecutive_failures + 1 WHERE id = $1 RETURNING consecutive_failures`,
      [endpointId],
    );
    return rows[0]?.consecutive_failures ?? 0;
  }

  async pauseEndpoint(endpointId: string, reason: string): Promise<void> {
    await this.ds.manager.update(
      WebhookEndpointEntity,
      { id: endpointId },
      { paused: true, pausedReason: reason },
    );
  }
}

const toRequest = (r: ApprovalRequestEntity): ApprovalRequest => ({
  id: r.id,
  subjectType: r.subjectType,
  subjectId: r.subjectId,
  requesterId: r.requesterId,
  steps: r.steps as unknown as ApprovalStep[],
  currentStep: r.currentStep,
  status: r.status as ApprovalStatus,
  decisions: (r.decisions as unknown as (Omit<Decision, 'at'> & { at: string })[]).map((d) => ({
    ...d,
    at: new Date(d.at),
  })),
  createdAt: r.createdAt,
  closedAt: r.closedAt,
});

/**
 * Implements the approvals module's store (`@rawasi/nest-approvals`). Saves carry a version, so
 * two people deciding at once cannot overwrite each other; the current approvers are stored as an
 * indexed array so the inbox is one query.
 */
export class TypeOrmApprovalRepository implements ApprovalStore {
  constructor(private readonly ds: DataSource) {}

  async create(r: ApprovalRequest, approverKeys: string[] = []): Promise<void> {
    await this.ds.manager.insert(ApprovalRequestEntity, {
      ...r,
      steps: asJson(r.steps) ?? [],
      decisions: asJson(r.decisions) ?? [],
      closedAt: r.closedAt ?? null,
      currentApprovers: approverKeys,
    });
  }

  async find(id: string): Promise<{ request: ApprovalRequest; version: number } | null> {
    const row = await this.ds.manager.findOne(ApprovalRequestEntity, { where: { id } });
    return row ? { request: toRequest(row), version: row.version } : null;
  }

  async save(
    r: ApprovalRequest,
    expectedVersion: number,
    approverKeys: string[] = [],
  ): Promise<boolean> {
    const res = await this.ds
      .createQueryBuilder()
      .update(ApprovalRequestEntity)
      .set({
        currentStep: r.currentStep,
        status: r.status,
        decisions: asJson(r.decisions) ?? [],
        closedAt: r.closedAt ?? null,
        currentApprovers: approverKeys,
        version: () => 'version + 1',
      })
      .where('id = :id AND version = :v', { id: r.id, v: expectedVersion })
      .execute();
    return (res.affected ?? 0) === 1;
  }

  async inbox(
    keys: string[],
    q: { page: number; limit: number; subjectType?: string },
  ): Promise<{ data: ApprovalRequest[]; total: number }> {
    if (keys.length === 0) return { data: [], total: 0 };
    const qb = this.ds
      .getRepository(ApprovalRequestEntity)
      .createQueryBuilder('a')
      .where(`a.status = 'pending' AND a.current_approvers && :keys::text[]`, { keys })
      .orderBy('a.createdAt', 'ASC')
      .addOrderBy('a.id', 'ASC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit);
    if (q.subjectType) qb.andWhere('a.subject_type = :t', { t: q.subjectType });
    const [rows, total] = await qb.getManyAndCount();
    return { data: rows.map(toRequest), total };
  }

  async forSubject(subjectType: string, subjectId: string): Promise<ApprovalRequest[]> {
    const rows = await this.ds.manager.find(ApprovalRequestEntity, {
      where: { subjectType, subjectId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return rows.map(toRequest);
  }
}

/** Implements the WhatsApp module's store (`@rawasi/nest-whatsapp`). */
export class TypeOrmWhatsAppMessages implements WhatsAppStore {
  constructor(private readonly ds: DataSource) {}

  async saveInbound(m: InboundMessage): Promise<boolean> {
    const res = await this.ds
      .createQueryBuilder()
      .insert()
      .into(WhatsAppMessageEntity)
      .values({
        phoneNumberId: m.phoneNumberId,
        waMessageId: m.messageId,
        direction: 'in',
        contact: m.from,
        contactName: m.name ?? null,
        type: m.type,
        text: m.text,
        media: asJson(m.media),
        at: m.at,
      })
      .orIgnore()
      .returning('id')
      .execute();
    return (res.raw as unknown[]).length === 1;
  }

  async saveOutbound(input: {
    phoneNumberId: string;
    waMessageId: string;
    to: string;
    type: string;
    text?: string | null;
    at: Date;
  }): Promise<void> {
    await this.ds.manager.insert(WhatsAppMessageEntity, {
      phoneNumberId: input.phoneNumberId,
      waMessageId: input.waMessageId,
      direction: 'out',
      contact: input.to.replace(/^\+/, ''),
      type: input.type,
      text: input.text ?? null,
      status: 'sent',
      at: input.at,
    });
  }

  async applyStatus(s: InboundStatus): Promise<boolean> {
    const row = await this.ds.manager.findOne(WhatsAppMessageEntity, {
      where: { waMessageId: s.messageId },
      select: ['id', 'status'],
    });
    if (!row || !isNewerStatus(row.status as InboundStatus['status'] | null, s.status))
      return false;
    const res = await this.ds.manager.update(
      WhatsAppMessageEntity,
      { id: row.id, status: row.status ?? undefined },
      { status: s.status, error: asJson(s.error) },
    );
    return (res.affected ?? 0) === 1;
  }

  /** When the customer last wrote (for the 24-hour window), to `phoneNumberId` when given. */
  async lastInboundAt(contact: string, phoneNumberId?: string): Promise<Date | null> {
    return (
      (
        await this.ds.manager.findOne(WhatsAppMessageEntity, {
          where: { contact, direction: 'in', ...(phoneNumberId ? { phoneNumberId } : {}) },
          order: { at: 'DESC' },
          select: ['at'],
        })
      )?.at ?? null
    );
  }

  /** One conversation, newest first; with `phoneNumberId`, with that business number only. */
  async thread(
    contact: string,
    q: { page: number; limit: number; phoneNumberId?: string },
  ): Promise<{ data: StoredMessage[]; total: number }> {
    const [rows, total] = await this.ds.manager.findAndCount(WhatsAppMessageEntity, {
      where: { contact, ...(q.phoneNumberId ? { phoneNumberId: q.phoneNumberId } : {}) },
      order: { at: 'DESC', id: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return { data: rows.map((r) => ({ ...r, direction: r.direction as 'in' | 'out' })), total };
  }

  /**
   * The inbox: one row per contact, newest conversation first, with what is still unanswered; with
   * `phoneNumberId`, that business number's conversations only.
   */
  async conversations(q: {
    page: number;
    limit: number;
    search?: string;
    phoneNumberId?: string;
  }): Promise<{ data: ConversationSummary[]; total: number }> {
    const like = q.search ? escapeLike(q.search) : null;
    const params: unknown[] = like ? [`${like.replace(/^\+/, '')}%`, `%${like}%`] : [];
    const filter = like ? 'WHERE l.contact LIKE $1 OR n.contact_name ILIKE $2' : '';
    if (q.phoneNumberId) params.push(q.phoneNumberId);
    const msgs = q.phoneNumberId
      ? `(SELECT * FROM whatsapp_messages WHERE phone_number_id = $${params.length})`
      : 'whatsapp_messages';
    const base = `
      WITH last AS (
        SELECT DISTINCT ON (contact) contact, at, text, direction FROM ${msgs} w ORDER BY contact, at DESC, id DESC
      ), n AS (SELECT contact, max(contact_name) AS contact_name FROM ${msgs} w GROUP BY contact),
      lo AS (SELECT contact, max(at) AS at FROM ${msgs} w WHERE direction = 'out' GROUP BY contact)
      SELECT l.contact, n.contact_name, l.at AS last_message_at, l.text AS last_text, l.direction AS last_direction,
        (SELECT count(*)::int FROM ${msgs} m WHERE m.contact = l.contact AND m.direction = 'in' AND (lo.at IS NULL OR m.at > lo.at)) AS unanswered
      FROM last l JOIN n USING (contact) LEFT JOIN lo USING (contact) ${filter}`;
    const limitAt = params.length + 1;
    const [rows, count] = await Promise.all([
      this.ds.query<InboxRow[]>(
        `${base} ORDER BY l.at DESC, l.contact LIMIT $${limitAt} OFFSET $${limitAt + 1}`,
        [...params, q.limit, (q.page - 1) * q.limit],
      ),
      this.ds.query<{ n: number }[]>(`SELECT count(*)::int AS n FROM (${base}) x`, params),
    ]);
    return {
      data: rows.map((r) => ({
        contact: r.contact,
        contactName: r.contact_name,
        lastMessageAt: r.last_message_at,
        lastText: r.last_text,
        lastDirection: r.last_direction,
        unanswered: r.unanswered,
      })),
      total: count[0]?.n ?? 0,
    };
  }
}

type InboxRow = {
  contact: string;
  contact_name: string | null;
  last_message_at: Date;
  last_text: string | null;
  last_direction: 'in' | 'out';
  unanswered: number;
};

/** A search term used inside LIKE: its own % and _ match themselves. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export class TypeOrmSequences {
  constructor(private readonly ds: DataSource) {}

  async next(name: string, period = '', tx?: EntityManager): Promise<number> {
    const rows = await (tx ?? this.ds.manager).query<{ value: string }[]>(
      `INSERT INTO sequences (name, period, value) VALUES ($1, $2, 1)
       ON CONFLICT (name, period) DO UPDATE SET value = sequences.value + 1 RETURNING value`,
      [name, period],
    );
    return Number(rows[0]!.value);
  }

  async nextNumber(prefix: string, year: number, tx?: EntityManager): Promise<string> {
    return formatSequence(prefix, await this.next(prefix, String(year), tx), { year });
  }
}

export class LedgerEntryError extends Error {
  constructor(readonly problems: string[]) {
    super(problems.join('; '));
    this.name = 'LedgerEntryError';
  }
}

export class TypeOrmLedger {
  constructor(private readonly ds: DataSource) {}

  async post(input: {
    date: string;
    memo?: string;
    reference?: string;
    createdBy: string;
    lines: JournalLine[];
    reversalOf?: string;
  }): Promise<string> {
    const problems = validateEntry(input.lines);
    if (problems.length) throw new LedgerEntryError(problems);
    return this.ds.transaction(async (tx) => {
      const entry = await tx.save(JournalEntryEntity, {
        date: input.date,
        memo: input.memo ?? null,
        reference: input.reference ?? null,
        reversalOf: input.reversalOf ?? null,
        createdBy: input.createdBy,
      });
      await tx.insert(
        JournalLineEntity,
        input.lines.map((l) => ({
          entryId: entry.id,
          accountId: l.accountId,
          debit: l.debit,
          credit: l.credit,
          memo: l.memo ?? null,
        })),
      );
      return entry.id;
    });
  }

  async trialBalance(before: string) {
    const sums = await this.ds
      .getRepository(JournalLineEntity)
      .createQueryBuilder('l')
      .innerJoin('l.entry', 'e')
      .select('l.account_id', 'accountId')
      .addSelect('SUM(l.debit)', 'debit')
      .addSelect('SUM(l.credit)', 'credit')
      .where('e.date < :before', { before })
      .groupBy('l.account_id')
      .getRawMany<{ accountId: string; debit: string; credit: string }>();
    const accounts = await this.ds.manager.find(LedgerAccountEntity, {
      where: { id: In(sums.map((s) => s.accountId)) },
      select: ['id', 'type'],
    });
    return trialBalance(
      sums.map((s) => ({
        accountId: s.accountId,
        debit: Number(s.debit),
        credit: Number(s.credit),
      })),
      new Map(accounts.map((a) => [a.id, a.type as AccountType])),
    );
  }
}

const subscriptionColumns = (s: StoredSubscription) => ({
  plan: s.plan,
  interval: s.interval,
  quantity: s.quantity,
  status: s.status,
  anchor: s.anchor,
  periodStart: s.periodStart,
  periodEnd: s.periodEnd,
  trialEnd: s.trialEnd,
  cancelAtPeriodEnd: s.cancelAtPeriodEnd,
  endedOn: s.endedOn,
  failedAttempts: s.failedAttempts,
  retryOn: s.retryOn,
  pendingChange: asJson(s.pendingChange),
  discount: asJson(s.discount),
  card: asJson(s.card),
});

const toSubscription = (r: SubscriptionEntity): StoredSubscription => ({
  id: r.id,
  subscriberId: r.subscriberId,
  plan: r.plan,
  interval: r.interval as Interval,
  quantity: r.quantity,
  status: r.status as SubscriptionStatus,
  anchor: r.anchor,
  periodStart: r.periodStart,
  periodEnd: r.periodEnd,
  trialEnd: r.trialEnd,
  cancelAtPeriodEnd: r.cancelAtPeriodEnd,
  endedOn: r.endedOn,
  failedAttempts: r.failedAttempts,
  retryOn: r.retryOn,
  pendingChange: r.pendingChange as PlanChoice | null,
  discount: r.discount as Discount | null,
  card: r.card as SavedCard | null,
  createdAt: r.createdAt,
});

const invoiceColumns = (i: StoredInvoice) => ({
  status: i.status,
  paymentId: i.paymentId,
  paymentReference: asJson(i.paymentReference),
  attempts: i.attempts,
  attention: i.attention,
  paidAt: i.paidAt,
});

const toInvoice = (r: SubscriptionInvoiceEntity): StoredInvoice => ({
  id: r.id,
  subscriptionId: r.subscriptionId,
  subscriberId: r.subscriberId,
  reason: r.reason as SubscriptionInvoiceReason,
  lines: r.lines as InvoiceLine[],
  total: r.total,
  vat: r.vat,
  status: r.status as SubscriptionInvoiceStatus,
  paymentId: r.paymentId,
  paymentReference: r.paymentReference as PaymentReference | null,
  attempts: r.attempts,
  attention: r.attention,
  createdAt: r.createdAt,
  paidAt: r.paidAt,
});

const toPayment = (r: SubscriptionPaymentEntity): StoredPayment => ({
  id: r.id,
  invoiceId: r.invoiceId,
  provider: r.provider,
  kind: r.kind as SubscriptionPaymentKind,
  outcome: r.outcome as SubscriptionPaymentOutcome,
  reference: r.reference as PaymentReference | null,
  createdAt: r.createdAt,
});

/**
 * Implements the subscriptions module's store (`@rawasi/nest-subscriptions`). Saves carry a version,
 * an invoice is settled only while it has the status it was read with, and each payment's outcome
 * is recorded once: so a webhook and the daily run can meet on the same subscription safely.
 */
export class TypeOrmSubscriptionStore implements SubscriptionStore {
  constructor(private readonly ds: DataSource) {}

  async create(s: StoredSubscription): Promise<void> {
    await this.ds.manager.insert(SubscriptionEntity, {
      id: s.id,
      subscriberId: s.subscriberId,
      createdAt: s.createdAt,
      ...subscriptionColumns(s),
    });
  }

  async find(id: string) {
    const row = await this.ds.manager.findOne(SubscriptionEntity, { where: { id } });
    return row ? { subscription: toSubscription(row), version: row.version } : null;
  }

  async findBySubscriber(subscriberId: string) {
    const row = await this.ds.manager.findOne(SubscriptionEntity, {
      where: { subscriberId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return row ? { subscription: toSubscription(row), version: row.version } : null;
  }

  async save(s: StoredSubscription, expectedVersion: number): Promise<boolean> {
    const res = await this.ds
      .createQueryBuilder()
      .update(SubscriptionEntity)
      .set({ ...subscriptionColumns(s), version: () => 'version + 1' })
      .where('id = :id AND version = :v', { id: s.id, v: expectedVersion })
      .execute();
    return (res.affected ?? 0) === 1;
  }

  async due(today: string, afterId: string | null, limit: number): Promise<StoredSubscription[]> {
    const qb = this.ds
      .getRepository(SubscriptionEntity)
      .createQueryBuilder('s')
      .where(
        `((s.status IN ('active', 'trialing') AND s.period_end <= :today) OR (s.status IN ('active', 'past_due') AND s.retry_on <= :today))`,
        { today },
      )
      .orderBy('s.id', 'ASC')
      .limit(limit);
    if (afterId) qb.andWhere('s.id > :afterId', { afterId });
    return (await qb.getMany()).map(toSubscription);
  }

  async list(q: { page: number; limit: number; status?: SubscriptionStatus }) {
    const [rows, total] = await this.ds.manager.findAndCount(SubscriptionEntity, {
      where: q.status ? { status: q.status } : {},
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return { data: rows.map(toSubscription), total };
  }

  async createInvoice(i: StoredInvoice): Promise<void> {
    await this.ds.manager.insert(SubscriptionInvoiceEntity, {
      id: i.id,
      subscriptionId: i.subscriptionId,
      subscriberId: i.subscriberId,
      reason: i.reason,
      lines: asJson(i.lines) ?? [],
      total: i.total,
      vat: i.vat,
      createdAt: i.createdAt,
      ...invoiceColumns(i),
    });
  }

  async findInvoice(id: string): Promise<StoredInvoice | null> {
    const row = await this.ds.manager.findOne(SubscriptionInvoiceEntity, { where: { id } });
    return row ? toInvoice(row) : null;
  }

  async addPayment(p: StoredPayment): Promise<boolean> {
    const res = await this.ds
      .createQueryBuilder()
      .insert()
      .into(SubscriptionPaymentEntity)
      .values({
        id: p.id,
        invoiceId: p.invoiceId,
        provider: p.provider ?? null,
        kind: p.kind,
        outcome: p.outcome,
        reference: asJson(p.reference),
        createdAt: p.createdAt,
      })
      .orIgnore()
      .returning('id')
      .execute();
    return (res.raw as unknown[]).length === 1;
  }

  async findPayment(id: string): Promise<StoredPayment | null> {
    const row = await this.ds.manager.findOne(SubscriptionPaymentEntity, { where: { id } });
    return row ? toPayment(row) : null;
  }

  async settlePayment(id: string, outcome: 'succeeded' | 'failed'): Promise<boolean> {
    const res = await this.ds.manager.update(
      SubscriptionPaymentEntity,
      { id, outcome: 'pending' },
      { outcome },
    );
    return (res.affected ?? 0) === 1;
  }

  async openInvoice(subscriptionId: string): Promise<StoredInvoice | null> {
    const row = await this.ds.manager.findOne(SubscriptionInvoiceEntity, {
      where: { subscriptionId, status: 'open' },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return row ? toInvoice(row) : null;
  }

  async saveInvoice(i: StoredInvoice, expectedStatus: SubscriptionInvoiceStatus): Promise<boolean> {
    const res = await this.ds.manager.update(
      SubscriptionInvoiceEntity,
      { id: i.id, status: expectedStatus },
      invoiceColumns(i),
    );
    return (res.affected ?? 0) === 1;
  }

  async invoices(subscriberId: string, q: { page: number; limit: number }) {
    const [rows, total] = await this.ds.manager.findAndCount(SubscriptionInvoiceEntity, {
      where: { subscriberId },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return { data: rows.map(toInvoice), total };
  }
}
