import type { OpenApiDoc } from '@rawasi/mcp';
import { PEOPLE_ONLY } from '../../common/permissions';

/** What this reads of a route in the API's document. */
export interface Operation {
  operationId?: string;
  summary?: string;
  parameters?: {
    name: string;
    in: string;
    required?: boolean;
    description?: string;
    schema?: unknown;
  }[];
  requestBody?: { content?: Record<string, { schema?: unknown }> };
  responses?: Record<string, { content?: Record<string, unknown> }>;
  security?: Record<string, string[]>[];
  'x-permissions'?: { all?: string[]; any?: string[] };
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

/** The document with only the routes `keep` keeps. */
export function withRoutes<D extends OpenApiDoc>(document: D, keep: (op: Operation) => boolean): D {
  const paths: OpenApiDoc['paths'] = {};
  for (const [path, item] of Object.entries(document.paths))
    for (const method of METHODS) {
      const op = item[method] as Operation | undefined;
      if (op && keep(op)) (paths[path] ??= {})[method] = op;
    }
  return { ...document, paths };
}

/** The keys a route names. */
export const keysOf = (op: Operation): string[] => {
  const { all = [], any = [] } = op['x-permissions'] ?? {};
  return [...all, ...any];
};

/**
 * A route a program may call: it names its permission, and none that only a person may hold (the
 * permissions guard refuses a program there, even where any of several would do).
 */
export const isForPrograms = (op: Operation): boolean => {
  const keys = keysOf(op);
  return keys.length > 0 && !keys.some((k) => PEOPLE_ONLY.includes(k));
};

/** What holding these keys opens, by what the route asks for. */
export const opens = (op: Operation, held: ReadonlySet<string>): boolean => {
  const { all = [], any = [] } = op['x-permissions'] ?? {};
  return all.every((k) => held.has(k)) && (any.length === 0 || any.some((k) => held.has(k)));
};

/** It answers with a file: nothing a model can read. */
export const answersFile = (op: Operation): boolean =>
  Object.entries(op.responses ?? {}).some(
    ([status, r]) =>
      status.startsWith('2') &&
      Object.keys(r.content ?? {}).some((type) => type !== 'application/json'),
  );

export const eachRoute = function* (
  document: OpenApiDoc,
): Generator<{ method: string; path: string; op: Operation }> {
  for (const [path, item] of Object.entries(document.paths))
    for (const method of METHODS) {
      const op = item[method] as Operation | undefined;
      if (op) yield { method: method.toUpperCase(), path, op };
    }
};
