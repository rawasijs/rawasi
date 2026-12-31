import 'reflect-metadata';
import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  UseInterceptors,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ApiErrorBody } from '@rawasi/shared';
import { createHealthController } from '../health';
import {
  IdempotencyInterceptor,
  RedisIdempotencyStore,
  type IdempotencyRedis,
} from '../idempotency';
import { setupApp } from '../setup-app';

class MemoryRedis implements IdempotencyRedis {
  data = new Map<string, string>();
  get(k: string) {
    return Promise.resolve(this.data.get(k) ?? null);
  }
  set(k: string, v: string, ...args: (string | number)[]) {
    if (args.includes('NX') && this.data.has(k)) return Promise.resolve(null);
    this.data.set(k, v);
    return Promise.resolve('OK');
  }
  del(...keys: string[]) {
    keys.forEach((k) => this.data.delete(k));
    return Promise.resolve(keys.length);
  }
}

let counter = 0;
let failNext = false;
const redis = new MemoryRedis();

@Controller('orders')
@UseInterceptors(new IdempotencyInterceptor(new RedisIdempotencyStore(redis)))
class OrdersController {
  @Post()
  create(@Body() body: Record<string, unknown>) {
    if (failNext) {
      failNext = false;
      throw new Error('db down');
    }
    counter++;
    return { id: `o${counter}`, ...body };
  }

  @Get('missing')
  missing() {
    throw new NotFoundException('Order not found');
  }
}

let dbUp = true;
const Health = createHealthController({
  checks: {
    db: () => (dbUp ? Promise.resolve() : Promise.reject(new Error('secret connection string'))),
    slow: () => new Promise(() => undefined),
  },
  timeoutMs: 20,
});
const HealthOk = createHealthController({
  path: 'health-ok',
  checks: { db: () => Promise.resolve() },
});

let app: INestApplication;
beforeAll(async () => {
  const m = await Test.createTestingModule({
    controllers: [OrdersController, Health, HealthOk],
  }).compile();
  app = m.createNestApplication({ logger: false });
  setupApp(app);
  await app.init();
});
afterAll(() => app.close());
const server = () => app.getHttpServer() as Parameters<typeof request>[0];

describe('health', () => {
  it('answers alive and ready', async () => {
    expect((await request(server()).get('/api/health').expect(200)).body).toEqual({ status: 'ok' });
    expect((await request(server()).get('/api/health-ok/ready').expect(200)).body).toEqual({
      status: 'ok',
      checks: { db: 'ok' },
    });
  });
  it('answers 503 naming the failing checks without details', async () => {
    dbUp = false;
    const res = await request(server()).get('/api/health/ready').expect(503);
    expect(res.body).toEqual({ status: 'error', checks: { db: 'error', slow: 'error' } });
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});

describe('IdempotencyInterceptor', () => {
  it('runs a keyed request once and replays the answer', async () => {
    const first = await request(server())
      .post('/api/orders')
      .set('idempotency-key', 'key-00000001')
      .send({ a: 1 })
      .expect(201);
    const again = await request(server())
      .post('/api/orders')
      .set('idempotency-key', 'key-00000001')
      .send({ a: 1 })
      .expect(201);
    expect(again.body).toEqual(first.body);
    expect(counter).toBe(1);
  });
  it('refuses the same key with another body', async () => {
    const res = await request(server())
      .post('/api/orders')
      .set('idempotency-key', 'key-00000001')
      .send({ a: 2 })
      .expect(422);
    expect((res.body as ApiErrorBody).errors[0]?.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });
  it('lets a failed request be retried with the same key', async () => {
    failNext = true;
    await request(server())
      .post('/api/orders')
      .set('idempotency-key', 'key-00000002')
      .send({})
      .expect(500);
    await request(server())
      .post('/api/orders')
      .set('idempotency-key', 'key-00000002')
      .send({})
      .expect(201);
  });
  it('passes requests without a key and refuses a malformed key', async () => {
    const before = counter;
    await request(server()).post('/api/orders').send({}).expect(201);
    await request(server()).post('/api/orders').send({}).expect(201);
    expect(counter).toBe(before + 2);
    await request(server())
      .post('/api/orders')
      .set('idempotency-key', 'bad key!')
      .send({})
      .expect(400);
  });
});

describe('translated errors', () => {
  it('answers in Arabic for an Arabic caller and in English otherwise', async () => {
    const ar = await request(server())
      .get('/api/orders/missing')
      .set('accept-language', 'ar-SA,ar;q=0.9')
      .expect(404);
    expect((ar.body as ApiErrorBody).message).toBe('غير موجود.');
    const en = await request(server()).get('/api/orders/missing').expect(404);
    expect((en.body as ApiErrorBody).message).toBe('Order not found');
  });
});

describe('AllExceptionsFilter through DI', () => {
  it('can be registered with APP_FILTER and options from a token', async () => {
    const { APP_FILTER } = await import('@nestjs/core');
    const { AllExceptionsFilter, ALL_EXCEPTIONS_FILTER_OPTIONS } =
      await import('../all-exceptions.filter');
    @Controller('di')
    class DiController {
      @Get() fail() {
        throw new NotFoundException('Order not found');
      }
    }
    const m = await Test.createTestingModule({
      controllers: [DiController],
      providers: [
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        { provide: ALL_EXCEPTIONS_FILTER_OPTIONS, useValue: { translate: false } },
      ],
    }).compile();
    const diApp = m.createNestApplication({ logger: false });
    await diApp.init();
    const res = await request(diApp.getHttpServer() as Parameters<typeof request>[0])
      .get('/di')
      .set('accept-language', 'ar')
      .expect(404);
    expect((res.body as ApiErrorBody).message).toBe('Order not found');
    await diApp.close();
  });

  it('copes with a request that has no headers', async () => {
    const { AllExceptionsFilter } = await import('../all-exceptions.filter');
    const json = vi.fn();
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status: () => ({ json }) }),
        getRequest: () => ({ originalUrl: '/x', id: 'r1' }),
      }),
    };
    new AllExceptionsFilter().catch(new NotFoundException(), host as never);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 404, requestId: 'r1' }),
    );
  });
});

describe('onError', () => {
  it('hears of every 500 with the route as declared, never of a 4xx, nor breaks the answer', async () => {
    const { AllExceptionsFilter } = await import('../all-exceptions.filter');
    const heard: unknown[] = [];
    const answer = (e: unknown, onError = (...args: unknown[]) => void heard.push(args)) => {
      const status = vi.fn(() => ({ json: vi.fn() }));
      const host = {
        switchToHttp: () => ({
          getResponse: () => ({ status }),
          getRequest: () => ({
            method: 'GET',
            originalUrl: '/api/users/7?email=a',
            route: { path: '/api/users/:id' },
            id: 'r1',
            headers: {},
          }),
        }),
      };
      const filter = new AllExceptionsFilter({ onError });
      (filter as unknown as { logger: { error: () => void } }).logger.error = () => undefined;
      filter.catch(e, host as never);
      return status;
    };
    const error = new TypeError('x');
    answer(error);
    answer(new NotFoundException());
    expect(heard).toEqual([
      [error, { status: 500, method: 'GET', route: '/api/users/:id', requestId: 'r1' }],
    ]);
    const status = answer(error, () => {
      throw new Error('the hook broke');
    });
    expect(status).toHaveBeenCalledWith(500);
  });
});

describe('deliberate 5xx', () => {
  it('keeps an AppError’s code on a 502 but still hides unexpected errors', async () => {
    const { AllExceptionsFilter } = await import('../all-exceptions.filter');
    const { AppError } = await import('../app-error');
    const run = (e: unknown) => {
      const json = vi.fn();
      const host = {
        switchToHttp: () => ({
          getResponse: () => ({ status: () => ({ json }) }),
          getRequest: () => ({ originalUrl: '/x', headers: {} }),
        }),
      };
      const filter = new AllExceptionsFilter();
      (filter as unknown as { logger: { error: () => void } }).logger.error = () => undefined;
      filter.catch(e, host as never);
      return (json.mock.calls[0]?.[0] as { errors: unknown[] }).errors;
    };
    expect(run(AppError.of(502, 'PROVIDER_FAILED', 'The provider refused'))).toEqual([
      { code: 'PROVIDER_FAILED', message: 'The provider refused' },
    ]);
    expect(run(new Error('db password'))).toEqual([
      { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    ]);
  });
});
