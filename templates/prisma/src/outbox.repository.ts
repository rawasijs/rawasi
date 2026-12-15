import { Prisma } from '@prisma/client';
import type { OutboxEvent, OutboxStore } from '@rawasi/events';
import type { Db } from './db';

/** How long a claimed event stays reserved for one relay before another may take it. */
const LEASE_SECONDS = 60;

type Row = {
  id: string;
  name: string;
  payload: unknown;
  aggregate_id: string | null;
  created_at: Date;
  attempts: number;
  next_attempt_at: Date | null;
  status: string;
  last_error: string | null;
};

export class PrismaOutboxStore implements OutboxStore<Prisma.TransactionClient> {
  constructor(private readonly db: Db) {}

  async insert(events: readonly OutboxEvent[], tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.db).outboxEvent.createMany({
      data: events.map((e) => ({
        id: e.id,
        name: e.name,
        payload: e.payload as Prisma.InputJsonValue,
        aggregateId: e.aggregateId ?? null,
        createdAt: e.createdAt,
        attempts: e.attempts,
        nextAttemptAt: e.nextAttemptAt,
        status: e.status,
      })),
    });
  }

  /** Takes due events under a short lease; `SKIP LOCKED` keeps two relays from taking the same row. */
  async claimDue(limit: number, now: Date): Promise<OutboxEvent[]> {
    const lease = new Date(now.getTime() + LEASE_SECONDS * 1000);
    const rows = await this.db.$queryRaw<Row[]>(Prisma.sql`
      UPDATE outbox_events SET locked_until = ${lease}
      WHERE id IN (
        SELECT id FROM outbox_events
        WHERE status = 'pending' AND next_attempt_at <= ${now} AND (locked_until IS NULL OR locked_until < ${now})
        ORDER BY next_attempt_at, id
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id, name, payload, aggregate_id, created_at, attempts, next_attempt_at, status, last_error`);
    return rows
      .sort(
        (a, b) =>
          (a.next_attempt_at?.getTime() ?? 0) - (b.next_attempt_at?.getTime() ?? 0) ||
          a.id.localeCompare(b.id),
      )
      .map((r) => ({
        id: r.id,
        name: r.name,
        payload: r.payload,
        ...(r.aggregate_id ? { aggregateId: r.aggregate_id } : {}),
        createdAt: r.created_at,
        attempts: r.attempts,
        nextAttemptAt: r.next_attempt_at,
        status: r.status as OutboxEvent['status'],
        ...(r.last_error ? { lastError: r.last_error } : {}),
      }));
  }

  async markPublished(id: string): Promise<void> {
    await this.db.outboxEvent.update({
      where: { id },
      data: { status: 'published', nextAttemptAt: null, lockedUntil: null },
    });
  }

  async markFailed(
    id: string,
    u: {
      attempts: number;
      nextAttemptAt: Date | null;
      status: 'pending' | 'dead';
      lastError: string;
    },
  ): Promise<void> {
    await this.db.outboxEvent.update({ where: { id }, data: { ...u, lockedUntil: null } });
  }
}
