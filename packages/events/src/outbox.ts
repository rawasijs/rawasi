import { randomUUID } from 'node:crypto';

export interface OutboxEvent {
  id: string;
  name: string;
  payload: unknown;
  /** The row the event is about, for ordering and debugging. */
  aggregateId?: string;
  createdAt: Date;
  attempts: number;
  /** null once published or given up. */
  nextAttemptAt: Date | null;
  status: 'pending' | 'published' | 'dead';
  lastError?: string;
}

/**
 * The project's `outbox_events` table. `insert` runs in the same transaction as the change, so
 * an event exists exactly when its change committed. `claimDue` takes due rows so two relays do
 * not take the same one (`FOR UPDATE SKIP LOCKED`).
 */
export interface OutboxStore<Tx = unknown> {
  insert(events: readonly OutboxEvent[], tx?: Tx): Promise<void>;
  claimDue(limit: number, now: Date): Promise<OutboxEvent[]>;
  markPublished(id: string, at: Date): Promise<void>;
  markFailed(
    id: string,
    update: {
      attempts: number;
      nextAttemptAt: Date | null;
      status: 'pending' | 'dead';
      lastError: string;
    },
  ): Promise<void>;
}

export function newOutboxEvent(
  name: string,
  payload: unknown,
  options: { aggregateId?: string; now?: Date } = {},
): OutboxEvent {
  const now = options.now ?? new Date();
  return {
    id: randomUUID(),
    name,
    payload,
    ...(options.aggregateId ? { aggregateId: options.aggregateId } : {}),
    createdAt: now,
    attempts: 0,
    nextAttemptAt: now,
    status: 'pending',
  };
}

export interface RelayOptions {
  store: OutboxStore;
  /** Hands the event on (an event bus, a queue, webhooks). Throwing means "try again later". */
  publish: (event: OutboxEvent) => Promise<void>;
  now?: () => Date;
  batchSize?: number;
  /** Tries before an event is marked dead (default 10). */
  maxAttempts?: number;
  /** Seconds before the next try after `attempts` failures (default: 2^attempts, at most an hour). */
  backoffSeconds?: (attempts: number) => number;
}

export interface RelayResult {
  published: number;
  failed: number;
  dead: number;
}

/** One pass of the relay: publish what is due. Run it from a job every few seconds. */
export async function relayOutbox(options: RelayOptions): Promise<RelayResult> {
  const now = (options.now ?? (() => new Date()))();
  const max = options.maxAttempts ?? 10;
  const backoff = options.backoffSeconds ?? ((n: number) => Math.min(2 ** n, 3600));
  const result: RelayResult = { published: 0, failed: 0, dead: 0 };
  for (const event of await options.store.claimDue(options.batchSize ?? 100, now)) {
    try {
      await options.publish(event);
      await options.store.markPublished(event.id, now);
      result.published++;
    } catch (e) {
      const attempts = event.attempts + 1;
      const dead = attempts >= max;
      await options.store.markFailed(event.id, {
        attempts,
        nextAttemptAt: dead ? null : new Date(now.getTime() + backoff(attempts) * 1000),
        status: dead ? 'dead' : 'pending',
        lastError: (e instanceof Error ? e.message : String(e)).slice(0, 500),
      });
      if (dead) result.dead++;
      else result.failed++;
    }
  }
  return result;
}
