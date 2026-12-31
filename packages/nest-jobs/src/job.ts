import type { Actor } from '@rawasi/nest-common';

/**
 * A kind of background work, named once and typed by its payload:
 *
 *   export const SEND_RECEIPT = defineJob<{ bookingId: string }>('send-receipt', { attempts: 5 });
 *
 * The payload is JSON: ids and small values, never secrets or whole records (read them in the
 * handler, so a retry sees today's data).
 */
export interface JobDefinition<T> {
  readonly name: string;
  /** Tries in all, the first included (default 3). */
  readonly attempts: number;
  /** First retry after this many ms, doubling each time (default 10 s). */
  readonly backoffMs: number;
  /** Jobs of this kind run at once per instance (default 1). */
  readonly concurrency: number;
  /** Type marker only; never set. */
  readonly __payload?: T;
}

export interface JobOptions {
  attempts?: number;
  backoffMs?: number;
  concurrency?: number;
}

const NAME = /^[a-z][a-z0-9]*(?:[-.][a-z0-9]+)*$/;

export function defineJob<T>(name: string, options: JobOptions = {}): JobDefinition<T> {
  if (!NAME.test(name)) throw new Error(`Job name "${name}" must be kebab-case (dots allowed)`);
  const attempts = options.attempts ?? 3;
  const concurrency = options.concurrency ?? 1;
  if (!Number.isInteger(attempts) || attempts < 1) throw new Error('attempts must be ≥ 1');
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error('concurrency must be ≥ 1');
  return { name, attempts, backoffMs: options.backoffMs ?? 10_000, concurrency };
}

/** What a handler knows about the run. */
export interface JobContext {
  id: string;
  name: string;
  /** 1 on the first try. */
  attempt: number;
  /** The request that enqueued the job, so its logs and audit entries line up. */
  requestId: string;
}

/** A Nest provider that does one kind of job. Throw to fail the try (it is retried). */
export interface JobHandler<T> {
  handle(data: T, ctx: JobContext): Promise<void>;
}

/** Ends retries at once: the input can never succeed (a deleted record, a bad state). */
export class PermanentJobError extends Error {
  override readonly name = 'PermanentJobError';
}

export interface EnqueueOptions {
  /** Run no earlier than this many ms from now. */
  delayMs?: number;
  /** Run no earlier than this time (wins over `delayMs`). */
  runAt?: Date;
  /**
   * The same key twice keeps one job (while the first is waiting or running): enqueue from a
   * retried request without doing the work twice.
   */
  dedupeKey?: string;
}

/** A cron schedule: one run per tick across every instance. */
export interface JobSchedule<T = unknown> {
  job: JobDefinition<T>;
  /** Cron with seconds optional: `0 3 * * *` = 03:00 every day. */
  cron: string;
  /** Default Asia/Riyadh. */
  timezone?: string;
  data?: T;
}

/** One finished try, for a project's `job_runs` table or metrics. */
export interface JobRun {
  id: string;
  name: string;
  attempt: number;
  status: 'succeeded' | 'failed' | 'retrying';
  startedAt: Date;
  durationMs: number;
  /** The error's message (never its stack or the payload). */
  error?: string;
  /** What was thrown, for a hook that keeps where it happened. */
  cause?: unknown;
  requestId: string;
}

/** What travels in the queue: the payload and where it came from. */
export interface JobEnvelope<T = unknown> {
  data: T;
  requestId: string;
  actor?: Actor;
}
