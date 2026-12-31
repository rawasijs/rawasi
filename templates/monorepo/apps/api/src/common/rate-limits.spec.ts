import { afterEach, describe, expect, it } from 'vitest';
import type { Env } from '../config/env';
import { RateLimits, trackerOf } from './rate-limits';

describe('RateLimits', () => {
  let limits: RateLimits | undefined;
  afterEach(() => limits?.onApplicationShutdown());

  it('counts an IPv6 by the network it is of: its many addresses are one caller', () => {
    const from = (ip: string) => trackerOf({ ip, headers: {} });
    expect(from('2a02:cb80:1:2::1')).toBe(from('2a02:cb80:1:2::ffff'));
    expect(from('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });

  it('goes on counting in memory while Redis is down', async () => {
    limits = new RateLimits({
      RATE_LIMIT: 2,
      JOBS_DRIVER: 'bullmq',
      REDIS_URL: 'redis://127.0.0.1:1',
    } as Env);
    const { storage } = limits.createThrottlerOptions() as {
      storage: { increment: (...a: unknown[]) => Promise<{ isBlocked: boolean }> };
    };
    const hit = () => storage.increment('someone', 60_000, 2, 60_000, 'default');
    const blocked = [await hit(), await hit(), await hit()].map((r) => r.isBlocked);
    expect(blocked).toEqual([false, false, true]);
  });
});
