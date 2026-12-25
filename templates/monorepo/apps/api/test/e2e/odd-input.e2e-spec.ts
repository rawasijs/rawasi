import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openApiDocument } from '../../src/bootstrap';
import { PrismaClient } from '../../src/generated/prisma';
import { bearer, createTestApp, resetDatabase, tokenFor, type ErrorBody } from './harness';

interface Property {
  type?: string;
  nullable?: boolean;
  items?: { $ref?: string };
}
type Properties = Record<string, Property>;
interface Route {
  method: 'get' | 'post' | 'put' | 'patch';
  path: string;
  query: string[];
  /** What it takes, and what it answers with. */
  body: Properties;
  answer: Properties;
}
type Json = { content?: Record<string, { schema?: { $ref?: string } }> };

const NOWHERE = '00000000-0000-4000-8000-000000000000';

/**
 * What no form sends and some program will, one day: refused with a 400 that names its field, never
 * a 500. Every route of the API's document is asked, those of a module added later too.
 */
describe('odd input', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let routes: Route[];

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    const { paths, components } = openApiDocument(app);
    const properties = (of: unknown): Properties => {
      const name = (of as Json | undefined)?.content?.['application/json']?.schema?.$ref;
      const schema = components?.schemas?.[name?.split('/').at(-1) ?? ''];
      return (schema as { properties?: Properties } | undefined)?.properties ?? {};
    };
    routes = Object.entries(paths).flatMap(([path, of]) =>
      (['get', 'post', 'put', 'patch'] as const).flatMap((method) => {
        const route = of[method];
        if (!route) return [];
        const parameters = (route.parameters ?? []).flatMap((p) => ('in' in p ? [p] : []));
        return {
          method,
          // An id of nothing, or the first of the few values a part of the path has.
          path: path.replace(/\{(\w+)\}/g, (_, name: string) => {
            const { schema } = parameters.find((p) => p.in === 'path' && p.name === name) ?? {};
            return String((schema as { enum?: string[] } | undefined)?.enum?.[0] ?? NOWHERE);
          }),
          query: parameters.flatMap((p) => (p.in === 'query' ? [p.name] : [])),
          body: properties(route.requestBody),
          answer: properties(route.responses['200']),
        };
      }),
    );
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  const ask = ({ method, path }: Route) =>
    request(app.getHttpServer())[method](path).set(bearer(admin));
  /** The bodies that were not refused for `field`: `PATCH /teams/… {"name":null}: 404`. */
  const letIn = async (asked: { route: Route; field: string; value: unknown }[]) => {
    const through: string[] = [];
    for (const { route, field, value } of asked) {
      const body = { [field]: value };
      const res = await ask(route).send(body);
      const { errors = [] } = res.body as Partial<ErrorBody>;
      if (res.status !== 400 || !errors.some((e) => e.field?.split('.')[0] === field))
        through.push(
          `${route.method.toUpperCase()} ${route.path} ${JSON.stringify(body)}: ${res.status}`,
        );
    }
    return through;
  };

  it('is a page further than any database counts', async () => {
    const lists = routes.filter((r) => r.method === 'get' && r.query.includes('page'));
    expect(lists.length).toBeGreaterThan(0);
    for (const list of lists)
      for (const page of ['99999999999999999999', '1e308'])
        expect((await ask(list).query({ page })).status, `${list.path}?page=${page}`).toBe(400);
  });

  it('is a chosen id that is none', async () => {
    const pickers = routes.filter((r) => r.query.includes('includeIds'));
    expect(pickers.length).toBeGreaterThan(0);
    // A picker of names (a kind of record) looks for it and finds nothing.
    for (const picker of pickers)
      expect((await ask(picker).query({ includeIds: 'abc' })).status, picker.path).toBeLessThan(
        500,
      );
  });

  it('is null in a change, for what never comes back null', async () => {
    const asked = routes
      .filter((r) => r.method === 'patch')
      .flatMap((route) =>
        Object.keys(route.body)
          .filter((field) => route.answer[field] && !route.answer[field].nullable)
          .map((field) => ({ route, field, value: null })),
      );
    expect(asked.length).toBeGreaterThan(0);
    expect(await letIn(asked)).toEqual([]);
  });

  it('is a list among the records of a list', async () => {
    const asked = routes
      .filter((r) => r.method !== 'get')
      .flatMap((route) =>
        Object.entries(route.body)
          .filter(([, property]) => property.type === 'array' && property.items?.$ref)
          .map(([field]) => ({ route, field, value: [[]] })),
      );
    expect(await letIn(asked)).toEqual([]);
  });
});
