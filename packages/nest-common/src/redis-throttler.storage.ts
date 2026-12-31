import { Logger } from '@nestjs/common';

/** The few Redis commands the limiter needs; an ioredis client fits as it is. */
export interface RedisLike {
  pttl(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  pexpire(key: string, ms: number): Promise<number>;
  set(key: string, value: string, mode: 'PX', ms: number): Promise<unknown>;
}

/** The shape @nestjs/throttler expects back (kept here so the throttler stays an optional peer). */
export interface ThrottlerRecord {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

export interface RedisThrottlerOptions {
  /** Key prefix, so several apps can share one Redis (default `throttle`). */
  prefix?: string;
  /**
   * What to do when Redis is down. `open` (default) lets the request through and logs a warning,
   * so an outage never locks everyone out; `closed` blocks it, for sign-in and OTP routes.
   */
  onError?: 'open' | 'closed';
  /**
   * What counts while Redis is down, in place of `onError`: the throttler's own in-memory storage
   * (`new ThrottlerStorageService()`), so an outage leaves each instance its own limits, not none.
   */
  fallback?: Pick<RedisThrottlerStorage, 'increment'>;
}

/**
 * Redis-backed storage for @nestjs/throttler, so limits hold across API instances (the in-memory
 * default multiplies an attacker's allowance by the number of replicas).
 *
 *   ThrottlerModule.forRootAsync({ inject: [REDIS], useFactory: (r) => ({ throttlers, storage: new RedisThrottlerStorage(r) }) })
 *
 * `ttl` and `blockDuration` arrive in milliseconds; the expiry fields returned are seconds, like
 * the throttler's own storage.
 */
export class RedisThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private readonly prefix: string;
  private readonly onError: 'open' | 'closed';
  private readonly fallback?: RedisThrottlerOptions['fallback'];

  constructor(
    private readonly redis: RedisLike,
    options: RedisThrottlerOptions = {},
  ) {
    this.prefix = options.prefix ?? 'throttle';
    this.onError = options.onError ?? 'open';
    this.fallback = options.fallback;
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerRecord> {
    const hitKey = `${this.prefix}:${throttlerName}:${key}`;
    const blockKey = `${this.prefix}:blocked:${throttlerName}:${key}`;
    try {
      const blockedMs = await this.redis.pttl(blockKey);
      if (blockedMs > 0) {
        const seconds = toSeconds(blockedMs);
        return {
          totalHits: limit + 1,
          timeToExpire: seconds,
          isBlocked: true,
          timeToBlockExpire: seconds,
        };
      }

      const totalHits = await this.redis.incr(hitKey);
      let hitTtl = await this.redis.pttl(hitKey);
      // First hit, or a key left without expiry by a crash between INCR and PEXPIRE.
      if (totalHits === 1 || hitTtl < 0) {
        await this.redis.pexpire(hitKey, ttl);
        hitTtl = ttl;
      }
      const timeToExpire = toSeconds(hitTtl);

      if (totalHits > limit) {
        const blockMs = blockDuration > 0 ? blockDuration : ttl;
        await this.redis.set(blockKey, '1', 'PX', blockMs);
        return { totalHits, timeToExpire, isBlocked: true, timeToBlockExpire: toSeconds(blockMs) };
      }
      return { totalHits, timeToExpire, isBlocked: false, timeToBlockExpire: 0 };
    } catch (error) {
      this.logger.warn(
        `Rate limit check failed (Redis unavailable), ${
          this.fallback ? 'counting in memory' : `failing ${this.onError}`
        }: ${error instanceof Error ? error.message : String(error)}`,
      );
      if (this.fallback)
        return this.fallback.increment(key, ttl, limit, blockDuration, throttlerName);
      const seconds = toSeconds(ttl);
      return this.onError === 'open'
        ? { totalHits: 0, timeToExpire: seconds, isBlocked: false, timeToBlockExpire: 0 }
        : {
            totalHits: limit + 1,
            timeToExpire: seconds,
            isBlocked: true,
            timeToBlockExpire: seconds,
          };
    }
  }
}

function toSeconds(ms: number): number {
  return Math.ceil(ms / 1000);
}
