import { Injectable, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { currentContext, runWithContext } from '@rawasi/nest-common';
import { afterEach, describe, expect, it } from 'vitest';
import {
  defineJob,
  HandlesJob,
  InlineJobQueue,
  JOB_QUEUE,
  JobsModule,
  PermanentJobError,
  type JobContext,
  type JobHandler,
  type JobRun,
} from '../index';

describe('defineJob', () => {
  it('fills defaults and checks names and numbers', () => {
    expect(defineJob('send-receipt')).toMatchObject({
      name: 'send-receipt',
      attempts: 3,
      backoffMs: 10_000,
      concurrency: 1,
    });
    expect(() => defineJob('Send Receipt')).toThrow(/kebab-case/);
    expect(() => defineJob('x', { attempts: 0 })).toThrow(/attempts/);
    expect(() => defineJob('x', { concurrency: 1.5 })).toThrow(/concurrency/);
  });
});

const GREET = defineJob<{ name: string }>('greet', { attempts: 3 });
const FLAKY = defineJob<{ failTimes: number }>('flaky', { attempts: 3 });
const DOOMED = defineJob<Record<string, never>>('doomed', { attempts: 5 });

const seen: { data: unknown; ctx: JobContext; requestId?: string; actor?: unknown }[] = [];
let flakyCalls = 0;

@Injectable()
@HandlesJob(GREET)
class GreetHandler implements JobHandler<{ name: string }> {
  handle(data: { name: string }, ctx: JobContext) {
    const c = currentContext();
    seen.push({ data, ctx, requestId: c?.requestId, actor: c?.actor });
    return Promise.resolve();
  }
}

@Injectable()
@HandlesJob(FLAKY)
class FlakyHandler implements JobHandler<{ failTimes: number }> {
  handle(data: { failTimes: number }) {
    flakyCalls++;
    return flakyCalls <= data.failTimes
      ? Promise.reject(new Error(`boom ${flakyCalls}`))
      : Promise.resolve();
  }
}

@Injectable()
@HandlesJob(DOOMED)
class DoomedHandler implements JobHandler<Record<string, never>> {
  handle() {
    return Promise.reject(new PermanentJobError('booking is gone'));
  }
}

@Module({ providers: [GreetHandler, FlakyHandler, DoomedHandler] })
class FeatureModule {}

async function inlineApp(runs: JobRun[]) {
  const ref = await Test.createTestingModule({
    imports: [
      JobsModule.forRoot({ driver: 'inline', onRun: (r) => void runs.push(r) }),
      FeatureModule,
    ],
  }).compile();
  const app = ref.createNestApplication({ logger: false });
  await app.init();
  return { app, jobs: app.get<InlineJobQueue>(JOB_QUEUE) };
}

describe('JobsModule (inline)', () => {
  afterEach(() => {
    seen.length = 0;
    flakyCalls = 0;
  });

  it('runs a job with the enqueuer’s request id and actor', async () => {
    const runs: JobRun[] = [];
    const { app, jobs } = await inlineApp(runs);
    const id = await runWithContext({ requestId: 'req-1', actor: { type: 'user', id: 'u1' } }, () =>
      jobs.enqueue(GREET, { name: 'Sara' }),
    );
    expect(seen).toHaveLength(0); // after the request's own work, not inside it
    await jobs.drain();
    expect(seen).toEqual([
      {
        data: { name: 'Sara' },
        ctx: { id, name: 'greet', attempt: 1, requestId: 'req-1' },
        requestId: 'req-1',
        actor: { type: 'user', id: 'u1' },
      },
    ]);
    expect(runs.map((r) => r.status)).toEqual(['succeeded']);
    await app.close();
  });

  it('acts as the system when nobody enqueued it in a request', async () => {
    const { app, jobs } = await inlineApp([]);
    await jobs.enqueue(GREET, { name: 'x' });
    await jobs.drain();
    expect(seen[0]!.actor).toEqual({ type: 'system', id: 'jobs' });
    await app.close();
  });

  it('retries a failing try and reports each one', async () => {
    const runs: JobRun[] = [];
    const { app, jobs } = await inlineApp(runs);
    await jobs.enqueue(FLAKY, { failTimes: 2 });
    await jobs.drain();
    expect(runs.map((r) => [r.attempt, r.status, r.error])).toEqual([
      [1, 'retrying', 'boom 1'],
      [2, 'retrying', 'boom 2'],
      [3, 'succeeded', undefined],
    ]);
    await app.close();
  });

  it('gives up after the last try', async () => {
    const runs: JobRun[] = [];
    const { app, jobs } = await inlineApp(runs);
    await jobs.enqueue(FLAKY, { failTimes: 9 });
    await jobs.drain();
    expect(runs.map((r) => r.status)).toEqual(['retrying', 'retrying', 'failed']);
    await app.close();
  });

  it('stops at once on a permanent error', async () => {
    const runs: JobRun[] = [];
    const { app, jobs } = await inlineApp(runs);
    await jobs.enqueue(DOOMED, {});
    await jobs.drain();
    expect(runs).toMatchObject([{ attempt: 1, status: 'failed', error: 'booking is gone' }]);
    expect(runs[0]!.cause).toBeInstanceOf(PermanentJobError);
    await app.close();
  });

  it('keeps one job per dedupe key while it waits', async () => {
    const { app, jobs } = await inlineApp([]);
    const a = await jobs.enqueue(GREET, { name: 'a' }, { dedupeKey: 'k' });
    const b = await jobs.enqueue(GREET, { name: 'b' }, { dedupeKey: 'k' });
    expect(b).toBe(a);
    await jobs.drain();
    expect(seen.map((s) => s.data)).toEqual([{ name: 'a' }]);
    expect(await jobs.enqueue(GREET, { name: 'c' }, { dedupeKey: 'k' })).not.toBe(a);
    await jobs.drain();
    await app.close();
  });

  it('refuses a job nothing handles', async () => {
    const { app, jobs } = await inlineApp([]);
    await expect(jobs.enqueue(defineJob('nobody'), {})).rejects.toThrow(/No handler/);
    await app.close();
  });

  it('refuses at start a schedule without a handler, and two handlers for one job', async () => {
    const orphan = Test.createTestingModule({
      imports: [
        JobsModule.forRoot({
          driver: 'inline',
          schedules: [{ job: defineJob('nightly'), cron: '0 3 * * *' }],
        }),
      ],
    }).compile();
    const app1 = (await orphan).createNestApplication({ logger: false });
    await expect(app1.init()).rejects.toThrow(/scheduled but has no handler/);

    @Injectable()
    @HandlesJob(GREET)
    class SecondGreet implements JobHandler<{ name: string }> {
      handle() {
        return Promise.resolve();
      }
    }
    const twice = await Test.createTestingModule({
      imports: [JobsModule.forRoot({ driver: 'inline' }), FeatureModule],
      providers: [SecondGreet],
    }).compile();
    await expect(twice.createNestApplication({ logger: false }).init()).rejects.toThrow(
      /two handlers/,
    );
  });

  it('needs a connection for Redis', async () => {
    const ref = Test.createTestingModule({
      imports: [JobsModule.forRoot({ driver: 'bullmq' })],
    }).compile();
    await expect(ref).rejects.toThrow(/Redis connection/);
  });
});
