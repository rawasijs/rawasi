/** The parts of an OpenAPI 3 document this reads (no dependency on @nestjs/swagger). */
export interface OpenApiDoc {
  paths: Record<string, Record<string, unknown>>;
  components?: { schemas?: Record<string, unknown> };
}

interface Operation {
  operationId?: string;
  summary?: string;
  description?: string;
  parameters?: {
    name: string;
    in: string;
    required?: boolean;
    description?: string;
    schema?: unknown;
  }[];
  requestBody?: { required?: boolean; content?: Record<string, { schema?: unknown }> };
  'x-permissions'?: { all?: string[]; any?: string[] };
  'x-person-only'?: boolean;
  'x-read-only'?: boolean;
}

export interface ApiTool {
  name: string;
  title: string;
  description: string;
  method: string;
  path: string;
  pathParams: string[];
  queryParams: string[];
  hasBody: boolean;
  inputSchema: { type: 'object'; properties: Record<string, unknown>; required: string[] };
  permissions: { all?: string[]; any?: string[] };
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean };
}

export interface ExcludedRoute {
  method: string;
  path: string;
  reason: 'person-only' | 'no-permission' | 'file-upload' | 'excluded' | 'no-operation-id';
}

export interface ToolsFromOpenApiOptions {
  /** Routes never offered as tools (the MCP endpoint itself, sign-in…): operationIds or path patterns. */
  exclude?: (string | RegExp)[];
  /** Tool names keep only these characters; long ones are cut (MCP clients cap names at 64). */
  maxNameLength?: number;
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

function resolveRefs(schema: unknown, doc: OpenApiDoc, seen: Set<string> = new Set()): unknown {
  if (Array.isArray(schema)) return schema.map((s) => resolveRefs(s, doc, seen));
  if (!schema || typeof schema !== 'object') return schema;
  const obj = schema as Record<string, unknown>;
  if (typeof obj.$ref === 'string') {
    const name = obj.$ref.replace('#/components/schemas/', '');
    if (seen.has(name)) return { type: 'object', description: `${name} (recursive)` };
    const target = doc.components?.schemas?.[name];
    return target ? resolveRefs(target, doc, new Set([...seen, name])) : { type: 'object' };
  }
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, resolveRefs(v, doc, seen)]));
}

function toolName(operationId: string, max: number): string {
  return operationId.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, max);
}

/**
 * Reads tools from the API's own OpenAPI document. A route becomes a tool only when it names
 * its permissions (`x-permissions`, set by `@RequirePermissions`); person-only routes, file uploads
 * and excluded routes are listed in `excluded` with the reason, so a test can assert there are no
 * surprises.
 */
export function toolsFromOpenApi(doc: OpenApiDoc, options: ToolsFromOpenApiOptions = {}) {
  const tools: ApiTool[] = [];
  const excluded: ExcludedRoute[] = [];
  const maxName = options.maxNameLength ?? 64;

  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const op = item[method] as Operation | undefined;
      if (!op) continue;
      const route = { method: method.toUpperCase(), path };
      const isExcluded = (options.exclude ?? []).some((rule) =>
        typeof rule === 'string' ? rule === op.operationId : rule.test(path),
      );
      if (isExcluded) excluded.push({ ...route, reason: 'excluded' });
      else if (!op.operationId) excluded.push({ ...route, reason: 'no-operation-id' });
      else if (op['x-person-only']) excluded.push({ ...route, reason: 'person-only' });
      else if (!op['x-permissions']) excluded.push({ ...route, reason: 'no-permission' });
      else if (op.requestBody?.content?.['multipart/form-data'])
        excluded.push({ ...route, reason: 'file-upload' });
      else tools.push(buildTool(doc, path, method, op, maxName));
    }
  }
  return { tools, excluded };
}

function buildTool(
  doc: OpenApiDoc,
  path: string,
  method: string,
  op: Operation,
  maxName: number,
): ApiTool {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  const pathParams: string[] = [];
  const queryParams: string[] = [];
  for (const p of op.parameters ?? []) {
    if (p.in !== 'path' && p.in !== 'query') continue;
    properties[p.name] = {
      ...(resolveRefs(p.schema, doc) as object),
      ...(p.description ? { description: p.description } : {}),
    };
    if (p.in === 'path') {
      pathParams.push(p.name);
      required.push(p.name);
    } else {
      queryParams.push(p.name);
      if (p.required) required.push(p.name);
    }
  }
  const bodySchema = op.requestBody?.content?.['application/json']?.schema;
  if (bodySchema) {
    properties.body = resolveRefs(bodySchema, doc);
    if (op.requestBody?.required) required.push('body');
  }
  const readOnly = method === 'get' || op['x-read-only'] === true;
  return {
    name: toolName(op.operationId!, maxName),
    title: op.summary ?? op.operationId!,
    description:
      [op.summary, op.description].filter(Boolean).join('\n\n') ||
      `${method.toUpperCase()} ${path}`,
    method: method.toUpperCase(),
    path,
    pathParams,
    queryParams,
    hasBody: Boolean(bodySchema),
    inputSchema: { type: 'object', properties, required },
    permissions: op['x-permissions'] ?? {},
    annotations: {
      readOnlyHint: readOnly,
      destructiveHint: method === 'delete',
      idempotentHint: method === 'get' || method === 'put' || method === 'delete',
    },
  };
}

/**
 * The tools a caller may see: those whose permissions `can` grants. For an API key, people-only
 * keys are never granted, so their tools never show.
 */
export function visibleTools(tools: readonly ApiTool[], can: (key: string) => boolean): ApiTool[] {
  return tools.filter((t) => {
    const { all, any } = t.permissions;
    if (all && !all.every(can)) return false;
    if (any && !any.some(can)) return false;
    return true;
  });
}
