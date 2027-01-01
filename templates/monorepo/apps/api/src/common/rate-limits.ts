import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import {
  ThrottlerStorageService,
  type ThrottlerModuleOptions,
  type ThrottlerOptionsFactory,
} from '@nestjs/throttler';
import { RedisThrottlerStorage } from '@rawasi/nest-common';
import { addressKey, visitorOf, type IncomingRequest } from '@rawasi/server';
import { Redis } from 'ioredis';
import { ENV, type Env } from '../config/env';

/**
 * Who a request counts against. With the site's key, a call the site's server makes for a visitor
 * counts against that visitor.
 */
export const trackerOf = (req: IncomingRequest, siteKey?: string): string =>
  addressKey(visitorOf(req, siteKey).ip);

/**
 * Requests per address a minute, on any route (one may set its own: `@Throttle`). Where the app runs
 * on Redis (JOBS_DRIVER=bullmq) they are counted there: the same count for every instance, kept when
 * one restarts. While Redis is down, and without it, each instance counts its own in memory.
 */
@Injectable()
export class RateLimits implements ThrottlerOptionsFactory, OnApplicationShutdown {
  private readonly logger = new Logger(RateLimits.name);
  private readonly memory = new ThrottlerStorageService();
  private redis?: Redis;

  constructor(@Inject(ENV) private readonly env: Env) {}

  createThrottlerOptions(): ThrottlerModuleOptions {
    return {
      throttlers: [{ limit: this.env.RATE_LIMIT, ttl: 60_000 }],
      getTracker: (req) =>
        trackerOf(
          req as unknown as IncomingRequest,
          // rawasi:feature cms
          this.env.SITE_API_KEY,
          // rawasi:end cms
        ),
      storage: this.storage(),
    };
  }

  private storage() {
    if (this.env.JOBS_DRIVER !== 'bullmq' || !this.env.REDIS_URL) return this.memory;
    // Answers at once or not at all: a request never waits for a Redis that is down.
    this.redis = new Redis(this.env.REDIS_URL, {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      commandTimeout: 1_000,
    });
    // Said by the storage at each request it counts itself; unheard, it would stop the process.
    this.redis.on('error', (e) => this.logger.debug(e.message));
    return new RedisThrottlerStorage(this.redis, { fallback: this.memory });
  }

  onApplicationShutdown(): void {
    this.memory.onApplicationShutdown();
    this.redis?.disconnect();
  }
}
