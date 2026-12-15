import { randomUUID } from 'node:crypto';
import type { RedisLike } from './redis';

/** Deletes the key only if it still holds our token, so a lock that expired and was retaken is not released by us. */
export const RELEASE_SCRIPT =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";

/**
 * A lock across instances: a scheduled job or a sync runs on one instance at a time. The TTL
 * must be longer than the work; if the holder dies, the lock frees itself when it expires.
 */
export class RedisLock {
  constructor(
    private readonly redis: RedisLike,
    private readonly prefix = 'lock',
  ) {}

  /** A token when acquired, or null when someone else holds it. */
  async acquire(name: string, ttlMs: number): Promise<string | null> {
    const token = randomUUID();
    const ok = await this.redis.set(`${this.prefix}:${name}`, token, 'PX', ttlMs, 'NX');
    return ok === 'OK' ? token : null;
  }

  async release(name: string, token: string): Promise<boolean> {
    return (await this.redis.eval(RELEASE_SCRIPT, 1, `${this.prefix}:${name}`, token)) === 1;
  }

  /** Runs `fn` if the lock is free; `{ ran: false }` when another instance has it. */
  async withLock<T>(
    name: string,
    ttlMs: number,
    fn: () => Promise<T>,
  ): Promise<{ ran: true; value: T } | { ran: false }> {
    const token = await this.acquire(name, ttlMs);
    if (!token) return { ran: false };
    try {
      return { ran: true, value: await fn() };
    } finally {
      await this.release(name, token).catch(() => false);
    }
  }
}
