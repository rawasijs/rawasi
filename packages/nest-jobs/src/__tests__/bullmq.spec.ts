import { Injectable, Module, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { runWithContext } from '@rawasi/nest-common';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  defineJob,
  HandlesJob,
  JOB_QUEUE,
  JobsModule,
  PermanentJobError,
  type JobContext,
  type JobHandler,
  type JobQueue,
  type JobRun,
  type JobsModuleOptions,
} from '../index';

/** A real Redis: REDIS_URL (CI starts one). Each test uses its own key prefix. */
const REDIS = process.env.REDIS_URL;

const PING = defineJob<{ n: number }>('ping', { attempts: 3, backoffMs: 50, concurrency: 2 });
const FAILS_ONCE = defineJob<Record<string, never>>('fails-once', { attempts: 3, backoffMs: 50 });
const GONE = defineJob<Record<string, never>>('gone', { attempts: 5, backoffMs: 50 });

const got: { n: number; ctx: JobContext; at: number }[] = [];
let failsOnceCalls = 0;

@Injectable()
@HandlesJob(PING)
class PingHandler implements JobHandler<{ n: number }> {
  handle(data: { n: number }, ctx: JobContext) {
    got.push({ n: data.n, ctx, at: Date.now() });
    return Promise.resolve();
  }
}
@Injectable()
@HandlesJob(FAILS_ONCE)
class FailsOnceHandler implements JobHandler<Record<string, never>> {
  handle() {
    return ++failsOnceCalls === 1
      ? Promise.reject(new Error('first try fails'))
      : Promise.resolve();
  }
}
@Injectable()
@HandlesJob(GONE)
class GoneHandler implements JobHandler<Record<string, never>> {
  handle() {
    return Promise.reject(new PermanentJobError('nothing to do'));
  }
}
@Module({ providers: [PingHandler, FailsOnceHandler, GoneHandler] })
class Handlers {}

const until = async (check: () => boolean, ms = 8000) => {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 25));
  }
};

describe.runIf(REDIS)('JobsModule on Redis (BullMQ)', () => {
  const apps: INestApplication[] = [];
  const start = async (o: Partial<JobsModuleOptions>) => {
    const ref = await Test.createTestingModule({
      imports: [JobsModule.forRoot({ driver: 'bullmq', connection: REDIS!, ...o }), Handlers],
    }).compile();
    const app = ref.createNestApplication({ logger: false });
    await app.init();
    apps.push(app);
    return app.get<JobQueue>(JOB_QUEUE);
  };
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((a) => a.close()));
    got.length = 0;
    failsOnceCalls = 0;
  });

  it('processes jobs with the request id that queued them', async () => {
    const jobs = await start({ prefix: `t-${randomUUID()}` });
    const id = await runWithContext({ requestId: 'req-9' }, () => jobs.enqueue(PING, { n: 1 }));
    await until(() => got.length === 1);
    expect(got[0]!.ctx).toEqual({ id, name: 'ping', attempt: 1, requestId: 'req-9' });
  });

  it('retries with backoff, and stops on a permanent error', async () => {
    const runs: JobRun[] = [];
    const jobs = await start({ prefix: `t-${randomUUID()}`, onRun: (r) => void runs.push(r) });
    await jobs.enqueue(FAILS_ONCE, {});
    await jobs.enqueue(GONE, {});
    await until(() => runs.filter((r) => r.status !== 'retrying').length === 2);
    expect(runs.filter((r) => r.name === 'fails-once').map((r) => r.status)).toEqual([
      'retrying',
      'succeeded',
    ]);
    expect(runs.filter((r) => r.name === 'gone')).toMatchObject([{ attempt: 1, status: 'failed' }]);
  });

  it('waits for a delay', async () => {
    const jobs = await start({ prefix: `t-${randomUUID()}` });
    const queued = Date.now();
    await jobs.enqueue(PING, { n: 2 }, { delayMs: 400 });
    await until(() => got.length === 1);
    expect(got[0]!.at - queued).toBeGreaterThanOrEqual(380);
  });

  it('keeps one job per dedupe key while it waits', async () => {
    const jobs = await start({ prefix: `t-${randomUUID()}` });
    const a = await jobs.enqueue(PING, { n: 3 }, { delayMs: 300, dedupeKey: 'booking-1' });
    const b = await jobs.enqueue(PING, { n: 4 }, { delayMs: 300, dedupeKey: 'booking-1' });
    expect(b).toBe(a);
    await until(() => got.length === 1);
    await new Promise((r) => setTimeout(r, 300));
    expect(got.map((g) => g.n)).toEqual([3]);
  });

  it('only enqueues when workers are off', async () => {
    const prefix = `t-${randomUUID()}`;
    const jobs = await start({ prefix, workers: false });
    await jobs.enqueue(PING, { n: 5 });
    await new Promise((r) => setTimeout(r, 300));
    expect(got).toHaveLength(0);
    // Another instance with workers picks it up.
    await start({ prefix });
    await until(() => got.length === 1);
  });

  it('keeps the configured schedules in Redis and removes the others', async () => {
    const prefix = `t-${randomUUID()}`;
    await start({
      prefix,
      workers: false,
      schedules: [
        { job: PING, cron: '0 3 * * *', data: { n: 0 } },
        { job: PING, cron: '0 4 * * *', data: { n: 0 } },
      ],
    });
    await start({
      prefix,
      workers: false,
      schedules: [{ job: PING, cron: '0 4 * * *', data: { n: 0 } }],
    });
    const q = new Queue('ping', { connection: { url: REDIS! }, prefix });
    const schedulers = await q.getJobSchedulers();
    await q.close();
    expect(schedulers.map((s) => [s.key, s.pattern, s.tz])).toEqual([
      ['ping@0 4 * * *', '0 4 * * *', 'Asia/Riyadh'],
    ]);
  });

  it('runs a schedule once per tick across instances', async () => {
    const prefix = `t-${randomUUID()}`;
    const schedules = [{ job: PING, cron: '* * * * * *', data: { n: 7 } }];
    await start({ prefix, schedules });
    await start({ prefix, schedules });
    await new Promise((r) => setTimeout(r, 2600));
    const ticks = got.map((g) => Math.floor(g.at / 1000));
    expect(got.length).toBeGreaterThanOrEqual(2);
    expect(new Set(ticks).size).toBe(ticks.length); // never two runs in the same second
    expect(got.every((g) => g.ctx.requestId === 'schedule:ping')).toBe(true);
  });
});
