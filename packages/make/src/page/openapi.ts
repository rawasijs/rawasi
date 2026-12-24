import { singularize } from '../names';
import { MakeError } from '../write';

/** The part of an OpenAPI 3 document a page needs (what `pnpm openapi:export` writes). */
export interface OpenApi {
  paths: Record<string, Partial<Record<'get' | 'post' | 'patch' | 'put' | 'delete', Operation>>>;
  components?: { schemas?: Record<string, Schema> };
}

interface Operation {
  parameters?: { name: string; in: string; schema?: Schema }[];
  requestBody?: { content?: Record<string, { schema?: Schema }> };
  responses?: Record<string, { content?: Record<string, { schema?: Schema }> }>;
  'x-permissions'?: { all?: string[]; any?: string[] };
}

interface Schema {
  $ref?: string;
  type?: string;
  format?: string;
  enum?: unknown[];
  description?: string;
  maxLength?: number;
  nullable?: boolean;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  allOf?: Schema[];
}

/** How a page shows and edits one field. */
export type PageKind =
  | 'string'
  | 'text'
  | 'int'
  | 'money'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'uuid'
  | 'mobile'
  | 'enum'
  | 'ref';

export interface PageField {
  name: string;
  kind: PageKind;
  optional: boolean;
  /** The body takes `null` for it (an optional field sent empty, or cleared). */
  nullable: boolean;
  /** An enum's values, in order. */
  values?: string[];
  /** A ref's module (its lookup route) and the property its picker rows are named by. */
  ref?: { resource: string; labelKey: string };
}

/** What a list may be filtered by: one of a fixed list, a yes/no, or another record. */
export interface PageFilter {
  name: string;
  kind: 'enum' | 'boolean' | 'ref';
  /** An enum's values, in order. */
  values?: string[];
  /** A ref's module and the property its picker rows are named by. */
  ref?: PageField['ref'];
}

export interface PageSpec {
  resource: string;
  /** The API's route for the list, with its prefix (`/api/v1/invoices`). */
  path: string;
  /** Schema names: the row, the bodies and the picker's row. */
  schemas: { row: string; create?: string; update?: string; option?: string };
  /** The form's fields, in the create body's order. */
  fields: PageField[];
  /** What a row is called (its first short text, else its first mobile). */
  label?: PageField;
  /** The list's other columns, at most four. */
  columns: PageField[];
  search: boolean;
  /** The one that reads best as tabs: a fixed list (مسودة، مرسلة…), else a yes/no. */
  filter?: PageFilter & { kind: 'enum' | 'boolean' };
  /** Every one the list takes, in the API's order, `filter` among them. */
  filters: PageFilter[];
  /** A row says when it was made (`createdAt`). */
  dated: boolean;
  routes: {
    get: boolean;
    create: boolean;
    update: boolean;
    remove: boolean;
    lookup: boolean;
    /** The list as an Excel or CSV file (`GET …/export`): the module has its sheet, so it imports too. */
    export: boolean;
  };
  /** The permission each route names (`x-permissions`). */
  permissions: { view: string; create?: string; update?: string; remove?: string };
  /** Fields a page cannot show (objects, lists), left out with their names. */
  skipped: string[];
}

const SKIP_PARAMS = new Set(['page', 'limit', 'search', 'sort']);
const camel = (kebab: string) => kebab.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

const refName = (s: Schema | undefined) =>
  s?.$ref?.startsWith('#/components/schemas/')
    ? s.$ref.slice('#/components/schemas/'.length)
    : undefined;

function schemaOf(doc: OpenApi, name: string | undefined): Schema | undefined {
  return name ? doc.components?.schemas?.[name] : undefined;
}

/** The schema of a JSON body or response, by `$ref`. */
const json = (c: Record<string, { schema?: Schema }> | undefined) =>
  c?.['application/json']?.schema;

/** A paged list's row schema: `{ data: Row[], meta }` (allOf or not). */
function listRow(op: Operation | undefined): string | undefined {
  const s = json(op?.responses?.['200']?.content);
  const props = s?.properties ?? s?.allOf?.find((p) => p.properties?.data)?.properties;
  return refName(props?.data?.items);
}

const permission = (op: Operation | undefined) =>
  op?.['x-permissions']?.all?.[0] ?? op?.['x-permissions']?.any?.[0];

/**
 * The field's kind from its schema: the generator's own descriptions tell money (halalas) and
 * mobiles apart; a long text is a text; an id with a module to pick from is a ref.
 */
function kindOf(s: Schema): PageKind | undefined {
  if (s.enum?.length) return 'enum';
  if (s.type === 'boolean') return 'boolean';
  if (s.type === 'integer' || s.type === 'number')
    return /halala/i.test(s.description ?? '') ? 'money' : 'int';
  if (s.type === 'string') {
    if (s.format === 'date') return 'date';
    if (s.format === 'date-time') return 'datetime';
    if (s.format === 'uuid') return 'uuid';
    if (/saudi mobile/i.test(s.description ?? '')) return 'mobile';
    return (s.maxLength ?? 0) > 200 ? 'text' : 'string';
  }
  return undefined;
}

/**
 * Where a ref's record is picked, when not from its own module, in order: a person (`ref:users`)
 * among the organization's members (whose picker answers with the person's id), or, in a project
 * without organizations, among every account.
 */
const PICKED_FROM: Record<string, readonly string[]> = { users: ['members', 'platform/users'] };

/** A picker row's name property: `label` (generated modules), else `name`, else the first text. */
function labelKey(row: Schema | undefined): string | undefined {
  const props = row?.properties ?? {};
  if (props.label) return 'label';
  if (props.name) return 'name';
  return Object.keys(props).find((k) => k !== 'id' && props[k]!.type === 'string');
}

/**
 * Reads one module's page from the API's document: its list, item, create, change, delete and
 * picker routes, its bodies' fields, its filters and the permission each route names.
 * `refTargets` maps an id field to the module it points at (from the Prisma schema), for refs
 * whose name does not say it (`openedById` → users).
 */
export function describeResource(
  doc: OpenApi,
  resource: string,
  refTargets: Map<string, string> = new Map(),
): PageSpec {
  // The module's own list: the shortest path ending in it (`/api/v1/invoices`, not
  // `/api/v1/subscriptions/mine/invoices`).
  const path = Object.keys(doc.paths)
    .filter((p) => p.endsWith(`/${resource}`) && doc.paths[p]!.get)
    .sort((a, b) => a.split('/').length - b.split('/').length)[0];
  if (!path)
    throw new MakeError(
      `apps/api/openapi.json has no GET …/${resource}: make the module, then pnpm -w api:types`,
    );
  const prefix = path.slice(0, -resource.length - 1);
  const list = doc.paths[path]!;
  const item = doc.paths[`${path}/{id}`] ?? {};
  const lookup = doc.paths[`${path}/lookup`]?.get;

  const row = listRow(list.get);
  if (!row) throw new MakeError(`GET ${path} is not a paged list ({ data, meta })`);
  const create = refName(json(list.post?.requestBody?.content));
  const update = refName(json(item.patch?.requestBody?.content));
  const option = listRow(lookup);

  const body = schemaOf(doc, create) ?? schemaOf(doc, row)!;
  const required = new Set(body.required ?? []);
  const skipped: string[] = [];
  const fields: PageField[] = [];
  for (const [name, s] of Object.entries(body.properties ?? {})) {
    if (create === undefined && ['id', 'createdAt', 'updatedAt'].includes(name)) continue;
    const kind = kindOf(s);
    if (!kind) {
      skipped.push(name);
      continue;
    }
    const field: PageField = {
      name,
      kind,
      optional: !required.has(name),
      nullable: s.nullable === true,
    };
    if (kind === 'enum') field.values = s.enum!.map(String);
    if (kind === 'uuid') {
      const target = refTargets.get(name) ?? guessTarget(doc, prefix, name);
      const from =
        target &&
        [...(PICKED_FROM[target] ?? []), target].find(
          (f) => doc.paths[`${prefix}/${f}/lookup`]?.get,
        );
      const picker = from ? doc.paths[`${prefix}/${from}/lookup`]?.get : undefined;
      const key = labelKey(schemaOf(doc, listRow(picker)));
      if (from && picker && key) {
        field.kind = 'ref';
        field.ref = { resource: from, labelKey: key };
      }
    }
    fields.push(field);
  }

  const rowProps = schemaOf(doc, row)?.properties ?? {};
  const shown = fields.filter((f) => rowProps[f.name] !== undefined);
  const label = shown.find((f) => f.kind === 'string') ?? shown.find((f) => f.kind === 'mobile');
  const columns = shown
    .filter((f) => f !== label && !['text', 'uuid', 'ref'].includes(f.kind))
    .slice(0, 4);

  const params = (list.get?.parameters ?? []).filter(
    (q) => q.in === 'query' && !SKIP_PARAMS.has(q.name),
  );
  const filters = params.flatMap((q): PageFilter[] => {
    if (q.schema?.enum?.length)
      return [{ name: q.name, kind: 'enum', values: q.schema.enum.map(String) }];
    if (q.schema?.type === 'boolean') return [{ name: q.name, kind: 'boolean' }];
    const ref = fields.find((f) => f.name === q.name)?.ref;
    return ref ? [{ name: q.name, kind: 'ref', ref }] : [];
  });
  const tabs = (kind: 'enum' | 'boolean') =>
    filters.find((f): f is PageFilter & { kind: typeof kind } => f.kind === kind);

  const view = permission(list.get);
  if (!view) throw new MakeError(`GET ${path} names no permission (x-permissions)`);
  return {
    resource,
    path,
    schemas: { row, create, update, option },
    fields,
    label,
    columns,
    search: (list.get?.parameters ?? []).some((q) => q.name === 'search'),
    filter: tabs('enum') ?? tabs('boolean'),
    filters,
    dated: rowProps.createdAt !== undefined,
    routes: {
      get: Boolean(item.get),
      create: Boolean(list.post && create),
      update: Boolean(item.patch && update),
      remove: Boolean(item.delete),
      lookup: Boolean(lookup && option),
      export: Boolean(doc.paths[`${path}/export`]?.get),
    },
    permissions: {
      view,
      create: permission(list.post),
      update: permission(item.patch),
      remove: permission(item.delete),
    },
    skipped,
  };
}

/** `customerId` → the module whose singular is `customer` and that has a picker. */
function guessTarget(doc: OpenApi, prefix: string, field: string): string | undefined {
  if (!field.endsWith('Id')) return undefined;
  const base = field.slice(0, -2);
  return Object.keys(doc.paths)
    .filter((p) => p.startsWith(`${prefix}/`) && p.endsWith('/lookup'))
    .map((p) => p.slice(prefix.length + 1, -'/lookup'.length))
    .find((kebab) => !kebab.includes('/') && camel(singularOf(kebab)) === base);
}

/** `invoice-items` → `invoice-item`. */
const singularOf = (kebab: string) => {
  const w = kebab.split('-');
  return [...w.slice(0, -1), singularize(w.at(-1)!)].join('-');
};
