import { Logger } from '@nestjs/common';
import { currentContext } from '@rawasi/nest-common';
import { BUSINESS_TIMEZONE } from '@rawasi/shared';
import type * as Bull from 'bullmq';
import type { Queue, Worker } from 'bullmq';
import {
  PermanentJobError,
  type EnqueueOptions,
  type JobDefinition,
  type JobEnvelope,
  type JobHandler,
  type JobSchedule,
} from './job';
import type { JobQueue } from './queue';
import { runOnce, type RunHooks } from './runner';

export interface Registered {
  job: JobDefinition<unknown>;
  handler: JobHandler<unknown>;
}

/** The driver the module runs: a queue the app enqueues on, started and stopped with the app. */
export interface JobsDriver extends JobQueue {
  start(
    registry: ReadonlyMap<string, Registered>,
    schedules: readonly JobSchedule[],
  ): Promise<void>;
  stop(): Promise<void>;
}

const envelopeOf = <T>(data: T): JobEnvelope<T> => {
  const ctx = currentContext();
  return { data, requestId: ctx?.requestId ?? '', ...(ctx?.actor ? { actor: ctx.actor } : {}) };
};

const delayOf = (o: EnqueueOptions, now: Date) =>
  o.runAt ? Math.max(0, o.runAt.getTime() - now.getTime()) : Math.max(0, o.delayMs ?? 0);

// ── Redis (BullMQ) ────────────────────────────────────────────────────────────

export type RedisConnection =
  string | { host: string; port?: number; password?: string; db?: number; tls?: boolean };

export interface BullDriverOptions {
  connection: RedisConnection;
  /** Redis key prefix (default `jobs`): keep it apart from the cache's keys. */
  prefix: string;
  /** false: this instance only enqueues (an API behind a separate worker process). */
  workers: boolean;
  /** Finished jobs kept for inspection (default 1000 completed, 5000 failed). */
  keepCompleted: number;
  keepFailed: number;
}

function ioredisOptions(c: RedisConnection) {
  if (typeof c !== 'string') {
    const { tls, ...rest } = c;
    return { ...rest, ...(tls ? { tls: {} } : {}), maxRetriesPerRequest: null };
  }
  const u = new URL(c);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    ...(u.password ? { password: decodeURIComponent(u.password) } : {}),
    ...(u.username ? { username: decodeURIComponent(u.username) } : {}),
    ...(u.pathname.length > 1 ? { db: Number(u.pathname.slice(1)) } : {}),
    ...(u.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

/** One BullMQ queue per job name; schedules kept in Redis so many instances run each tick once. */
export class BullJobsDriver implements JobsDriver {
  private readonly logger = new Logger('Jobs');
  private readonly queues = new Map<string, Queue>();
  private workers: Worker[] = [];
  private bull?: typeof Bull;

  constructor(
    private readonly options: BullDriverOptions,
    private readonly hooks: RunHooks,
  ) {}

  private async lib() {
    this.bull ??= await import('bullmq');
    return this.bull;
  }

  private async queue<T>(job: JobDefinition<T>): Promise<Queue> {
    let q = this.queues.get(job.name);
    if (!q) {
      const { Queue } = await this.lib();
      q = new Queue(job.name, {
        connection: ioredisOptions(this.options.connection),
        prefix: this.options.prefix,
        defaultJobOptions: {
          attempts: job.attempts,
          backoff: { type: 'exponential', delay: job.backoffMs },
          removeOnComplete: { count: this.options.keepCompleted },
          removeOnFail: { count: this.options.keepFailed },
        },
      });
      this.queues.set(job.name, q);
    }
    return q;
  }

  async enqueue<T>(job: JobDefinition<T>, data: T, options: EnqueueOptions = {}): Promise<string> {
    const q = await this.queue(job);
    const added = await q.add(job.name, envelopeOf(data), {
      delay: delayOf(options, this.hooks.now()),
      ...(options.dedupeKey ? { deduplication: { id: `${job.name}:${options.dedupeKey}` } } : {}),
    });
    return added.id!;
  }

  async start(registry: ReadonlyMap<string, Registered>, schedules: readonly JobSchedule[]) {
    const { Worker, UnrecoverableError } = await this.lib();
    if (this.options.workers) {
      for (const { job, handler } of registry.values()) {
        const worker = new Worker<JobEnvelope>(
          job.name,
          async (j) => {
            const attempt = j.attemptsMade + 1;
            try {
              await runOnce(
                handler,
                j.data,
                { id: j.id!, name: job.name, attempt, requestId: j.data.requestId },
                attempt >= (j.opts.attempts ?? 1),
                this.hooks,
                this.logger,
              );
            } catch (e) {
              if (e instanceof PermanentJobError) throw new UnrecoverableError(e.message);
              throw e;
            }
          },
          {
            connection: ioredisOptions(this.options.connection),
            prefix: this.options.prefix,
            concurrency: job.concurrency,
          },
        );
        worker.on('error', (e) => this.logger.error(`Worker ${job.name}: ${e.message}`));
        this.workers.push(worker);
      }
    }
    await this.syncSchedules(registry, schedules);
  }

  /** The configured schedules are the truth: added or changed ones are written, removed ones deleted. */
  private async syncSchedules(
    registry: ReadonlyMap<string, Registered>,
    schedules: readonly JobSchedule[],
  ) {
    const wanted = new Map<string, JobSchedule[]>();
    for (const s of schedules) wanted.set(s.job.name, [...(wanted.get(s.job.name) ?? []), s]);
    const names = new Set([...registry.keys(), ...wanted.keys()]);
    for (const name of names) {
      const job = registry.get(name)?.job ?? wanted.get(name)![0]!.job;
      const q = await this.queue(job);
      const ids = new Set<string>();
      for (const s of wanted.get(name) ?? []) {
        const id = `${name}@${s.cron}`;
        ids.add(id);
        const envelope: JobEnvelope = { data: s.data ?? {}, requestId: `schedule:${name}` };
        await q.upsertJobScheduler(
          id,
          { pattern: s.cron, tz: s.timezone ?? BUSINESS_TIMEZONE },
          { name, data: envelope },
        );
      }
      for (const existing of await q.getJobSchedulers()) {
        if (existing.key && !ids.has(existing.key)) await q.removeJobScheduler(existing.key);
      }
    }
  }

  async stop() {
    await Promise.all(this.workers.map((w) => w.close()));
    await Promise.all([...this.queues.values()].map((q) => q.close()));
    this.workers = [];
    this.queues.clear();
  }
}

// ── In process (tests, local runs without Redis) ──────────────────────────────

/**
 * Runs each job in this process right after the current request's work (the next tick), with the
 * same retries but no waiting between them. Delays and schedules are ignored. Call `drain()` in a
 * test to wait until every job has finished.
 */
export class InlineJobQueue implements JobsDriver {
  private readonly logger = new Logger('Jobs');
  private registry: ReadonlyMap<string, Registered> = new Map();
  private readonly running = new Map<string, Promise<void>>();
  private readonly byKey = new Map<string, string>();
  private seq = 0;

  constructor(private readonly hooks: RunHooks) {}

  start(registry: ReadonlyMap<string, Registered>): Promise<void> {
    this.registry = registry;
    return Promise.resolve();
  }

  enqueue<T>(job: JobDefinition<T>, data: T, options: EnqueueOptions = {}): Promise<string> {
    const r = this.registry.get(job.name);
    if (!r) return Promise.reject(new Error(`No handler for job "${job.name}"`));
    const key = options.dedupeKey ? `${job.name}:${options.dedupeKey}` : undefined;
    const existing = key ? this.byKey.get(key) : undefined;
    if (existing) return Promise.resolve(existing);
    const id = `inline-${++this.seq}`;
    const envelope = envelopeOf(data);
    const run = (async () => {
      await new Promise<void>((resolve) => setImmediate(resolve));
      for (let attempt = 1; attempt <= job.attempts; attempt++) {
        try {
          await runOnce(
            r.handler,
            envelope,
            { id, name: job.name, attempt, requestId: envelope.requestId },
            attempt === job.attempts,
            this.hooks,
            this.logger,
          );
          return;
        } catch (e) {
          if (e instanceof PermanentJobError) return;
        }
      }
    })().finally(() => {
      this.running.delete(id);
      if (key) this.byKey.delete(key);
    });
    this.running.set(id, run);
    if (key) this.byKey.set(key, id);
    return Promise.resolve(id);
  }

  /** Resolves once every queued job (and any job they queued) has finished. */
  async drain(): Promise<void> {
    while (this.running.size > 0) await Promise.all([...this.running.values()]);
  }

  async stop(): Promise<void> {
    await this.drain();
  }
}
