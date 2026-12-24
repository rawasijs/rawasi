import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONTACT_LIMIT } from '../../src/modules/cms/site/site.controller';
import { createTestApp } from './harness';

const KEY = process.env.SITE_API_KEY!;
const { limit } = CONTACT_LIMIT.default;

describe('the site’s visitors, told apart by the API', () => {
  let app: INestApplication<App>;
  /** An empty form, refused by what it lacks (400) until the limit refuses it unread (429). */
  const send = async (headers: Record<string, string>) =>
    (await request(app.getHttpServer()).post('/api/v1/site/messages').set(headers).send({})).status;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('counts what a visitor sends against them alone, as the site’s server names them', async () => {
    const visitor = (ip: string) => ({ 'x-site-key': KEY, 'x-visitor-ip': ip });
    for (let i = 0; i < limit; i++) expect(await send(visitor('203.0.113.7'))).toBe(400);
    expect(await send(visitor('203.0.113.7'))).toBe(429);
    expect(await send(visitor('203.0.113.8'))).toBe(400);
  });

  it('believes nobody else: a new address in each call is still the caller’s own', async () => {
    const forged = (i: number, key?: string) => ({
      'x-visitor-ip': `198.51.100.${i}`,
      ...(key ? { 'x-site-key': key } : {}),
    });
    for (let i = 0; i < limit; i++)
      expect(await send(forged(i, i % 2 ? 'a-guess' : undefined))).toBe(400);
    expect(await send(forged(99))).toBe(429);
  });
});
