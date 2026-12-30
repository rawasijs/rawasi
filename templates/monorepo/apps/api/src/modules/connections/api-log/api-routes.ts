import { Injectable } from '@nestjs/common';
import type { OpenApiDoc } from '@rawasi/mcp';
import { PERMISSION_CATALOG } from '../../../common/permissions';
import type { ApiFieldDto, ApiResourceDto, ApiRouteDto } from '../dto/api.dto';
import {
  eachRoute,
  isForPrograms,
  keysOf,
  opens,
  withRoutes,
  type Operation,
} from '../program-routes';

interface Schema {
  $ref?: string;
  type?: string;
  format?: string;
  description?: string;
  enum?: unknown[];
  items?: Schema;
  allOf?: Schema[];
  properties?: Record<string, Schema>;
  required?: string[];
}

/**
 * The routes a program with a key may call, read from the API's own document at start
 * (`configureApp`): what the «API» page documents, and how a call is named in the log. A new route
 * that names its permission is here by itself.
 */
@Injectable()
export class ApiRoutes {
  private routes = new Map<string, { op: Operation; shown: ApiRouteDto }>();
  private document: OpenApiDoc = { paths: {} };

  load(document: OpenApiDoc): void {
    this.document = withRoutes(document, isForPrograms);
    this.routes = new Map(
      [...eachRoute(this.document)].map(({ method, path, op }) => [
        `${method} ${path}`,
        {
          op,
          shown: {
            method,
            path,
            title: op.summary ?? op.operationId ?? path,
            permissions: keysOf(op),
            resource: resourceNamed(keysOf(op)[0]!),
            fields: this.fieldsOf(op),
          },
        },
      ]),
    );
  }

  /** Those a program that may be given these keys can reach. */
  list(keys: readonly string[]): ApiRouteDto[] {
    const held = new Set(keys);
    return [...this.routes.values()].filter((r) => opens(r.op, held)).map((r) => r.shown);
  }

  /** What a call was about, by its method and its pattern (`/teams/{id}`). */
  resourceOf(method: string, path: string): ApiResourceDto | null {
    return this.routes.get(`${method} ${path}`)?.shown.resource ?? null;
  }

  /**
   * The document of those routes alone, for Postman and code generators: with the shapes they use
   * and no other, and the key as all they are sent with.
   */
  openApi(server: string, keys: readonly string[]) {
    const held = new Set(keys);
    const { paths } = withRoutes(this.document, (op) => opens(op, held));
    for (const [path, item] of Object.entries(paths))
      paths[path] = Object.fromEntries(
        Object.entries(item).map(([method, op]) => [
          method,
          { ...(op as Operation), security: KEY },
        ]),
      );
    const all = this.document.components?.schemas ?? {};
    const used = [...namesIn(paths, all)].sort().map((name) => [name, all[name]]);
    return {
      ...this.document,
      servers: [{ url: server }],
      paths,
      components: {
        schemas: Object.fromEntries(used) as Record<string, unknown>,
        securitySchemes: { key: { type: 'http', scheme: 'bearer' } },
      },
    };
  }

  private fieldsOf(op: Operation): ApiFieldDto[] {
    const schemas = this.document.components?.schemas ?? {};
    const resolve = (s: Schema | undefined): Schema => {
      const ref = s?.$ref ?? (s?.allOf?.length === 1 ? s.allOf[0]?.$ref : undefined);
      return ref ? ((schemas[ref.split('/').pop()!] as Schema | undefined) ?? {}) : (s ?? {});
    };
    const body = Object.values(op.requestBody?.content ?? {})[0]?.schema as Schema | undefined;
    const { properties = {}, required = [] } = resolve(body);
    return [
      ...(op.parameters ?? []).map((p) => ({
        name: p.name,
        in: p.in,
        type: typeName(p.schema as Schema | undefined),
        required: p.required === true,
        description: p.description ?? null,
      })),
      ...Object.entries(properties).map(([name, s]) => ({
        name,
        in: 'body',
        type: typeName(s),
        required: required.includes(name),
        description: s.description ?? null,
      })),
    ];
  }
}

const KEY = [{ key: [] }];

/** Every schema these routes name, and those they are made of. */
function namesIn(value: unknown, all: Record<string, unknown>, found = new Set<string>()) {
  for (const [, name] of JSON.stringify(value).matchAll(/"#\/components\/schemas\/([^"]+)"/g)) {
    if (found.has(name!)) continue;
    found.add(name!);
    if (all[name!]) namesIn(all[name!], all, found);
  }
  return found;
}

function resourceNamed(key: string): ApiResourceDto {
  const name = key.slice(0, key.indexOf(':'));
  const found = PERMISSION_CATALOG.find((r) => r.resource === name);
  return { key: name, label: found?.label ?? { ar: name, en: name } };
}

function typeName(s: Schema | undefined): string {
  if (!s) return 'string';
  if (s.enum) return s.enum.map(String).join(' | ');
  if (s.type === 'array') return `${typeName(s.items)}[]`;
  return s.format ?? s.type ?? 'object';
}
