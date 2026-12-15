import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openApiDocument } from '../../src/bootstrap';
import { createTestApp } from './harness';

/**
 * The web and phone apps type every call from openapi.json (packages/api-types): it must be the
 * API's own document. After changing a route or a DTO: `pnpm api:types` at the root.
 */
describe('openapi.json', () => {
  let app: INestApplication<App>;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('is the API’s document as it is now', () => {
    const committed: unknown = JSON.parse(readFileSync('openapi.json', 'utf8'));
    expect(openApiDocument(app)).toEqual(committed);
  });
});
