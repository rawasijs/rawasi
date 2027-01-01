import { describe, expect, it } from 'vitest';
import { RedisThrottlerStorage, type RedisLike } from '../redis-throttler.storage';
import {
  currentActor,
  currentContext,
  requestContextMiddleware,
  runWithContext,
  setActor,
} from '../request-context';
import { pinoHttpOptions } from '../logging';
import type { RequestWithId } from '../request-id';
import type { ServerResponse } from 'node:http';

/** An in-memory Redis with a clock we move by hand. */
class FakeRedis implements RedisLike {
  now = 0;
  failing = false;
  private readonly data = new Map<string, { value: number; expiresAt: number | null }>();

  private live(key: string) {
    const e = this.data.get(key);
    if (e && e.expiresAt !== null && e.expiresAt <= this.now) this.data.delete(key);
    return this.data.get(key);
  }
  private check() {
    if (this.failing) throw new Error('connection refused');
  }
  pttl(key: string) {
    this.check();
    const e = this.live(key);
    return Promise.resolve(!e ? -2 : e.expiresAt === null ? -1 : e.expiresAt - this.now);
  }
  incr(key: string) {
    this.check();
    const e = this.live(key) ?? { value: 0, expiresAt: null };
    e.value += 1;
    this.data.set(key, e);
    return Promise.resolve(e.value);
  }
  pexpire(key: string, ms: number) {
    this.check();
    const e = this.live(key);
    if (e) e.expiresAt = this.now + ms;
    return Promise.resolve(e ? 1 : 0);
  }
  set(key: string, _v: string, _m: 'PX', ms: number) {
    this.check();
    this.data.set(key, { value: 1, expiresAt: this.now + ms });
    return Promise.resolve('OK');
  }
}

describe('RedisThrottlerStorage', () => {
  it('counts hits within the window and blocks past the limit', async () => {
    const redis = new FakeRedis();
    const store = new RedisThrottlerStorage(redis);
    const results = [];
    for (let i = 0; i < 3; i++) results.push(await store.increment('ip', 60_000, 2, 0, 'default'));
    expect(results.map((r) => r.isBlocked)).toEqual([false, false, true]);
    expect(results[0]).toMatchObject({ totalHits: 1, timeToExpire: 60 });
  });

  it('stays blocked for the block duration, then starts over', async () => {
    const redis = new FakeRedis();
    const store = new RedisThrottlerStorage(redis);
    await store.increment('ip', 1000, 1, 5000, 'login');
    expect((await store.increment('ip', 1000, 1, 5000, 'login')).isBlocked).toBe(true);
    redis.now = 3000;
    expect((await store.increment('ip', 1000, 1, 5000, 'login')).timeToBlockExpire).toBe(2);
    redis.now = 6000;
    expect(await store.increment('ip', 1000, 1, 5000, 'login')).toMatchObject({
      isBlocked: false,
      totalHits: 1,
    });
  });

  it('fails open by default when Redis is down', async () => {
    const redis = new FakeRedis();
    redis.failing = true;
    const store = new RedisThrottlerStorage(redis);
    expect((await store.increment('ip', 1000, 1, 0, 'x')).isBlocked).toBe(false);
  });

  it('counts with its fallback while Redis is down', async () => {
    const redis = new FakeRedis();
    redis.failing = true;
    const fallback = new RedisThrottlerStorage(new FakeRedis());
    const store = new RedisThrottlerStorage(redis, { fallback });
    expect((await store.increment('ip', 1000, 1, 0, 'x')).isBlocked).toBe(false);
    expect((await store.increment('ip', 1000, 1, 0, 'x')).isBlocked).toBe(true);
  });

  it('can fail closed for sensitive routes', async () => {
    const redis = new FakeRedis();
    redis.failing = true;
    const store = new RedisThrottlerStorage(redis, { onError: 'closed' });
    expect((await store.increment('ip', 1000, 1, 0, 'otp')).isBlocked).toBe(true);
  });
});

describe('request context', () => {
  it('carries the request id and actor through async work', async () => {
    const req = { id: 'req-1', headers: {} } as unknown as RequestWithId;
    const seen = await new Promise<unknown>((resolve) => {
      requestContextMiddleware()(req, {} as ServerResponse, () => {
        setActor({ type: 'user', id: 'u1' });
        void Promise.resolve().then(() =>
          resolve({ id: currentContext()?.requestId, actor: currentActor() }),
        );
      });
    });
    expect(seen).toEqual({ id: 'req-1', actor: { type: 'user', id: 'u1' } });
  });

  it('runs work outside HTTP with its own context', () => {
    const actor = runWithContext({ actor: { type: 'system', id: 'nightly' } }, () =>
      currentActor(),
    );
    expect(actor).toEqual({ type: 'system', id: 'nightly' });
    expect(currentContext()).toBeUndefined();
  });
});

describe('pinoHttpOptions', () => {
  it('redacts credentials and reuses the request id', () => {
    const opts = pinoHttpOptions({ extraRedact: ['*.phone'] });
    expect(opts.redact.paths).toEqual(
      expect.arrayContaining(['req.headers.authorization', '*.password', '*.phone']),
    );
    expect(opts.genReqId({ id: 'abc', headers: {} } as never)).toBe('abc');
  });
  it('does not log health checks', () => {
    expect(pinoHttpOptions().autoLogging.ignore({ url: '/api/health/ready' } as never)).toBe(true);
  });
});

describe('appErrorFor', () => {
  it('is the same class, narrowed to a project’s codes', async () => {
    const { AppError, appErrorFor } = await import('../app-error');
    type Code = 'BOOKING_LOCKED' | 'NOT_FOUND';
    const ProjectError = appErrorFor<Code>();
    const e = ProjectError.of(409, 'BOOKING_LOCKED', 'locked', { field: 'id' });
    expect(e).toBeInstanceOf(AppError);
    expect(e.items).toEqual([{ code: 'BOOKING_LOCKED', message: 'locked', field: 'id' }]);
    // @ts-expect-error a code the project does not have does not compile
    ProjectError.of(400, 'NOPE', 'x');
  });
});
