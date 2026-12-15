import { createHash } from 'node:crypto';
import {
  HttpStatus,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { BASE_ERROR_CODES } from '@rawasi/shared';
import { catchError, from, mergeMap, of, tap, throwError, type Observable } from 'rxjs';
import { AppError } from './app-error';

export const IDEMPOTENCY_HEADER = 'idempotency-key';

export interface IdempotencyRecord {
  state: 'pending' | 'done';
  fingerprint: string;
  statusCode?: number;
  body?: unknown;
}

/** Where keys live (Redis). `start` must be atomic: true only for the first caller. */
export interface IdempotencyStore {
  start(key: string, fingerprint: string, ttlMs: number): Promise<boolean>;
  get(key: string): Promise<IdempotencyRecord | null>;
  finish(key: string, record: IdempotencyRecord, ttlMs: number): Promise<void>;
  clear(key: string): Promise<void>;
}

/** The Redis commands the store needs; an ioredis client fits. */
export interface IdempotencyRedis {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ...args: (string | number)[]): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
}

export class RedisIdempotencyStore implements IdempotencyStore {
  constructor(
    private readonly redis: IdempotencyRedis,
    private readonly prefix = 'idem',
  ) {}
  async start(key: string, fingerprint: string, ttlMs: number) {
    const record: IdempotencyRecord = { state: 'pending', fingerprint };
    return (
      (await this.redis.set(`${this.prefix}:${key}`, JSON.stringify(record), 'PX', ttlMs, 'NX')) ===
      'OK'
    );
  }
  async get(key: string) {
    const raw = await this.redis.get(`${this.prefix}:${key}`);
    return raw ? (JSON.parse(raw) as IdempotencyRecord) : null;
  }
  async finish(key: string, record: IdempotencyRecord, ttlMs: number) {
    await this.redis.set(`${this.prefix}:${key}`, JSON.stringify(record), 'PX', ttlMs);
  }
  async clear(key: string) {
    await this.redis.del(`${this.prefix}:${key}`);
  }
}

interface RequestLike {
  method: string;
  originalUrl?: string;
  url?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  user?: { id?: string; userId?: string };
}
interface ResponseLike {
  statusCode: number;
  status(code: number): unknown;
}

/**
 * Makes retried writes safe: a POST/PUT/PATCH/DELETE with an `Idempotency-Key` header runs once;
 * repeating it (a double tap, a retry after a timeout) returns the first answer. The same key with
 * a different body is refused, and a request still running answers 409. Keys are per caller.
 * Requests without the header pass through untouched.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly store: IdempotencyStore,
    private readonly ttlMs = 24 * 60 * 60 * 1000,
  ) {}

  private async decide(
    key: string,
    fingerprint: string,
    res: ResponseLike,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    if (await this.store.start(key, fingerprint, this.ttlMs)) {
      return next.handle().pipe(
        tap((body) => {
          void this.store.finish(
            key,
            { state: 'done', fingerprint, statusCode: res.statusCode, body },
            this.ttlMs,
          );
        }),
        catchError((err: unknown) => {
          // A failed request may be retried with the same key.
          void this.store.clear(key);
          return throwError(() => err);
        }),
      );
    }
    const existing = await this.store.get(key);
    if (existing && existing.fingerprint !== fingerprint) {
      throw AppError.of(
        HttpStatus.UNPROCESSABLE_ENTITY,
        BASE_ERROR_CODES.IDEMPOTENCY_KEY_REUSED,
        'This Idempotency-Key was used with a different request',
      );
    }
    if (!existing || existing.state === 'pending') {
      throw AppError.of(
        HttpStatus.CONFLICT,
        BASE_ERROR_CODES.CONFLICT,
        'This request is still being processed',
      );
    }
    if (existing.statusCode) res.status(existing.statusCode);
    return of(existing.body);
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<RequestLike>();
    const res = context.switchToHttp().getResponse<ResponseLike>();
    const header = req.headers[IDEMPOTENCY_HEADER];
    const raw = Array.isArray(header) ? header[0] : header;
    if (!raw || !['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next.handle();
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(raw)) {
      return throwError(() =>
        AppError.of(
          HttpStatus.BAD_REQUEST,
          BASE_ERROR_CODES.BAD_REQUEST,
          'Idempotency-Key must be 8–128 letters, digits, - or _',
        ),
      );
    }
    const caller = req.user?.userId ?? req.user?.id ?? 'anonymous';
    const path = (req.originalUrl ?? req.url ?? '').split('?')[0];
    const key = createHash('sha256').update(`${caller}|${req.method}|${path}|${raw}`).digest('hex');
    const fingerprint = createHash('sha256')
      .update(JSON.stringify(req.body ?? null))
      .digest('hex');

    return from(this.decide(key, fingerprint, res, next)).pipe(mergeMap((stream) => stream));
  }
}
