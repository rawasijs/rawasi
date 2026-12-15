import type { RedisLike } from './redis';

export interface CacheOptions {
  redis: RedisLike;
  /** App prefix, so several apps can share one Redis. */
  prefix: string;
  /** Called when Redis fails; the cache then behaves as a miss (fail open). */
  onError?: (error: unknown) => void;
}

/**
 * A cache namespace: every key has a time to live, values are JSON, and the whole namespace can
 * be invalidated at once (by bumping its version, no SCAN). Dates come back as strings.
 */
export class CacheNamespace {
  private readonly inflight = new Map<string, Promise<unknown>>();

  constructor(
    private readonly options: CacheOptions,
    readonly name: string,
    private readonly defaultTtlMs: number,
  ) {
    if (!/^[a-z][a-z0-9:-]*$/.test(name)) throw new Error(`Bad cache namespace: ${name}`);
    if (!(defaultTtlMs > 0)) throw new Error('A cache namespace needs a TTL');
  }

  private versionKey(): string {
    return `${this.options.prefix}:${this.name}:v`;
  }

  private async key(key: string): Promise<string> {
    const version = (await this.options.redis.get(this.versionKey())) ?? '0';
    return `${this.options.prefix}:${this.name}:${version}:${key}`;
  }

  private fail(error: unknown): void {
    this.options.onError?.(error);
  }

  async get<T>(key: string): Promise<T | undefined> {
    try {
      const raw = await this.options.redis.get(await this.key(key));
      return raw === null ? undefined : (JSON.parse(raw) as T);
    } catch (e) {
      this.fail(e);
      return undefined;
    }
  }

  async set(key: string, value: unknown, ttlMs = this.defaultTtlMs): Promise<void> {
    if (value === undefined) return;
    try {
      await this.options.redis.set(await this.key(key), JSON.stringify(value), 'PX', ttlMs);
    } catch (e) {
      this.fail(e);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.options.redis.del(await this.key(key));
    } catch (e) {
      this.fail(e);
    }
  }

  /** Drops every key in the namespace (old keys expire by their TTL). */
  async invalidateAll(): Promise<void> {
    try {
      await this.options.redis.incr(this.versionKey());
    } catch (e) {
      this.fail(e);
    }
  }

  /**
   * The cached value, or loads, stores and returns it. Concurrent calls for one key in this
   * process share one load, so a cold key does not stampede the database.
   */
  async getOrSet<T>(key: string, load: () => Promise<T>, ttlMs = this.defaultTtlMs): Promise<T> {
    const hit = await this.get<T>(key);
    if (hit !== undefined) return hit;
    const running = this.inflight.get(key);
    if (running) return running as Promise<T>;
    const p = (async () => {
      try {
        const value = await load();
        await this.set(key, value, ttlMs);
        return value;
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, p);
    return p;
  }
}

export class Cache {
  constructor(private readonly options: CacheOptions) {}

  namespace(name: string, defaultTtlMs: number): CacheNamespace {
    return new CacheNamespace(this.options, name, defaultTtlMs);
  }
}
