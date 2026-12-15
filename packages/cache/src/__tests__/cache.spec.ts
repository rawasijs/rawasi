import { describe, expect, it, vi } from 'vitest';
import { Cache } from '../cache';
import { RedisLock, RELEASE_SCRIPT } from '../lock';
import type { RedisLike } from '../redis';

class FakeRedis implements RedisLike {
  now = 0;
  down = false;
  data = new Map<string, { v: string; exp: number | null }>();
  private live(k: string) {
    const e = this.data.get(k);
    if (e && e.exp !== null && e.exp <= this.now) this.data.delete(k);
    return this.data.get(k);
  }
  private check() {
    if (this.down) throw new Error('ECONNREFUSED');
  }
  get(k: string) {
    this.check();
    return Promise.resolve(this.live(k)?.v ?? null);
  }
  set(k: string, v: string, ...args: (string | number)[]) {
    this.check();
    const px = args.indexOf('PX');
    if (args.includes('NX') && this.live(k)) return Promise.resolve(null);
    this.data.set(k, { v, exp: px >= 0 ? this.now + Number(args[px + 1]) : null });
    return Promise.resolve('OK');
  }
  del(...keys: string[]) {
    this.check();
    let n = 0;
    for (const k of keys) if (this.data.delete(k)) n++;
    return Promise.resolve(n);
  }
  incr(k: string) {
    this.check();
    const n = Number(this.live(k)?.v ?? 0) + 1;
    this.data.set(k, { v: String(n), exp: null });
    return Promise.resolve(n);
  }
  eval(script: string, _n: number, key: string | number, token: string | number) {
    if (script !== RELEASE_SCRIPT) throw new Error('unknown script');
    if (this.live(String(key))?.v === String(token)) {
      this.data.delete(String(key));
      return Promise.resolve(1);
    }
    return Promise.resolve(0);
  }
}

describe('CacheNamespace', () => {
  it('stores JSON with a TTL and misses after it', async () => {
    const redis = new FakeRedis();
    const ns = new Cache({ redis, prefix: 'app' }).namespace('users', 1000);
    await ns.set('u1', { name: 'Sara' });
    expect(await ns.get('u1')).toEqual({ name: 'Sara' });
    redis.now = 1001;
    expect(await ns.get('u1')).toBeUndefined();
  });
  it('loads once for concurrent misses', async () => {
    const ns = new Cache({ redis: new FakeRedis(), prefix: 'app' }).namespace('perms', 60_000);
    const load = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 5));
      return ['tasks:view'];
    });
    const results = await Promise.all([
      ns.getOrSet('u1', load),
      ns.getOrSet('u1', load),
      ns.getOrSet('u1', load),
    ]);
    expect(results).toEqual([['tasks:view'], ['tasks:view'], ['tasks:view']]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(await ns.getOrSet('u1', load)).toEqual(['tasks:view']);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('invalidates the whole namespace without touching others', async () => {
    const cache = new Cache({ redis: new FakeRedis(), prefix: 'app' });
    const a = cache.namespace('a', 10_000);
    const b = cache.namespace('b', 10_000);
    await a.set('k', 1);
    await b.set('k', 2);
    await a.invalidateAll();
    expect(await a.get('k')).toBeUndefined();
    expect(await b.get('k')).toBe(2);
  });
  it('fails open when Redis is down', async () => {
    const redis = new FakeRedis();
    const onError = vi.fn();
    const ns = new Cache({ redis, prefix: 'app', onError }).namespace('x', 1000);
    redis.down = true;
    expect(await ns.getOrSet('k', () => Promise.resolve('fresh'))).toBe('fresh');
    expect(onError).toHaveBeenCalled();
  });
  it('refuses a namespace without a TTL or with a bad name', () => {
    const cache = new Cache({ redis: new FakeRedis(), prefix: 'app' });
    expect(() => cache.namespace('x', 0)).toThrow(/TTL/);
    expect(() => cache.namespace('Bad Name', 10)).toThrow();
  });
});

describe('RedisLock', () => {
  it('lets one holder in and releases only its own lock', async () => {
    const redis = new FakeRedis();
    const lock = new RedisLock(redis);
    const t1 = await lock.acquire('sync', 1000);
    expect(t1).not.toBeNull();
    expect(await lock.acquire('sync', 1000)).toBeNull();
    expect(await lock.release('sync', 'someone-else')).toBe(false);
    expect(await lock.release('sync', t1!)).toBe(true);
  });
  it('frees itself when the holder dies', async () => {
    const redis = new FakeRedis();
    const lock = new RedisLock(redis);
    await lock.acquire('job', 1000);
    redis.now = 1001;
    expect(await lock.acquire('job', 1000)).not.toBeNull();
  });
  it('runs work only when the lock is free', async () => {
    const lock = new RedisLock(new FakeRedis());
    const fn = vi.fn().mockResolvedValue(42);
    expect(await lock.withLock('nightly', 1000, fn)).toEqual({ ran: true, value: 42 });
    const held = await lock.acquire('nightly', 1000);
    expect(held).not.toBeNull();
    expect(await lock.withLock('nightly', 1000, fn)).toEqual({ ran: false });
  });
});
