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
import type { ConversationSummary, StoredMessage, WhatsAppStore } from '@rawasi/nest-whatsapp';
import type { Delivery, SendResult, WebhookStore } from '@rawasi/webhooks';
import { isNewerStatus, type InboundMessage, type InboundStatus } from '@rawasi/whatsapp';
import {
  asJson,
  ApprovalRequestEntity,
  JournalEntryEntity,
  JournalLineEntity,
  LedgerAccountEntity,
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

  async lastInboundAt(contact: string): Promise<Date | null> {
    return (
      (
        await this.ds.manager.findOne(WhatsAppMessageEntity, {
          where: { contact, direction: 'in' },
          order: { at: 'DESC' },
          select: ['at'],
        })
      )?.at ?? null
    );
  }

  async thread(
    contact: string,
    q: { page: number; limit: number },
  ): Promise<{ data: StoredMessage[]; total: number }> {
    const [rows, total] = await this.ds.manager.findAndCount(WhatsAppMessageEntity, {
      where: { contact },
      order: { at: 'DESC', id: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return { data: rows.map((r) => ({ ...r, direction: r.direction as 'in' | 'out' })), total };
  }

  /** The inbox: one row per contact, newest conversation first, with what is still unanswered. */
  async conversations(q: {
    page: number;
    limit: number;
    search?: string;
  }): Promise<{ data: ConversationSummary[]; total: number }> {
    const like = q.search ? escapeLike(q.search) : null;
    const params: unknown[] = like ? [`${like.replace(/^\+/, '')}%`, `%${like}%`] : [];
    const filter = like ? 'WHERE l.contact LIKE $1 OR n.contact_name ILIKE $2' : '';
    const base = `
      WITH last AS (
        SELECT DISTINCT ON (contact) contact, at, text, direction FROM whatsapp_messages ORDER BY contact, at DESC, id DESC
      ), n AS (SELECT contact, max(contact_name) AS contact_name FROM whatsapp_messages GROUP BY contact),
      lo AS (SELECT contact, max(at) AS at FROM whatsapp_messages WHERE direction = 'out' GROUP BY contact)
      SELECT l.contact, n.contact_name, l.at AS last_message_at, l.text AS last_text, l.direction AS last_direction,
        (SELECT count(*)::int FROM whatsapp_messages m WHERE m.contact = l.contact AND m.direction = 'in' AND (lo.at IS NULL OR m.at > lo.at)) AS unanswered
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
