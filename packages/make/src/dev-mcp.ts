// `rawasi mcp`: what an AI coding tool may ask about this project while it works on it, as an
// MCP server on stdio. Read only: nothing here changes a file or a row.
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { installedPackages, projectFeatures } from './ai';
import { readEnvFile } from './doctor';
import { parseModels } from './schema';

export interface DevTool {
  name: string;
  description: string;
  inputSchema: { type: 'object'; properties: Record<string, unknown>; required?: string[] };
  run(args: Record<string, unknown>): Promise<string>;
}

/** Runs one read-only statement and gives its rows (tests pass their own). */
export type ReadOnlyQuery = (databaseUrl: string, sql: string) => Promise<unknown[]>;

export interface DevToolsOptions {
  root: string;
  query?: ReadOnlyQuery;
  /** Where else to look for @rawasi packages (tests). */
  packageDirs?: readonly string[];
}

/** The most rows a query answers with, and how long it may run. */
export const QUERY_ROW_LIMIT = 100;
const QUERY_SECONDS = 5;

type Operation = {
  operationId?: string;
  summary?: string;
  parameters?: unknown[];
  requestBody?: unknown;
  responses?: unknown;
  'x-permissions'?: { all?: string[]; any?: string[] };
};
type OpenApi = {
  paths: Record<string, Record<string, Operation>>;
  components?: { schemas?: Record<string, unknown> };
};
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

const text = (args: Record<string, unknown>, key: string) => {
  const v = args[key];
  return typeof v === 'string' ? v.trim() : '';
};

function readText(file: string): string | null {
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}

/** A .env file's settings; none when it is missing. */
const envOf = (file: string): Record<string, string> => {
  const raw = readText(file);
  return raw ? readEnvFile(raw) : {};
};

/** The API's document, with every `$ref` written out (to `depth`). */
function resolve(value: unknown, doc: OpenApi, depth = 6): unknown {
  if (Array.isArray(value)) return value.map((v) => resolve(v, doc, depth));
  if (!value || typeof value !== 'object') return value;
  const ref = (value as { $ref?: unknown }).$ref;
  if (typeof ref === 'string') {
    const name = ref.replace('#/components/schemas/', '');
    return depth > 0 ? resolve(doc.components?.schemas?.[name], doc, depth - 1) : { $ref: name };
  }
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, resolve(v, doc, depth)] as const),
  );
}

/** Which SQL the project speaks, from its DATABASE_URL (its address is never shown). */
const databaseName = (url: string | undefined) =>
  url ? (url.startsWith('mysql:') ? 'MySQL or MariaDB' : 'PostgreSQL') : 'DATABASE_URL is not set';

/** What a statement that reads starts with; the database is what refuses the rest. */
const READS = /^\(*\s*(select|with|show|explain|describe|desc|table|values)\b/i;

/** The rows as JSON an AI can read: big integers as text, dates as ISO. */
const rowsJson = (rows: unknown[]) =>
  JSON.stringify(rows, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v), 2);

interface RawClient {
  $executeRawUnsafe(sql: string): Promise<number>;
  $queryRawUnsafe<T>(sql: string): Promise<T>;
}
interface ProjectClient extends RawClient {
  $transaction<T>(work: (tx: RawClient) => Promise<T>): Promise<T>;
  $disconnect(): Promise<void>;
}

/** The login `database_query` reads by, where DATABASE_URL's own may do more than read and write rows. */
const READER = 'rawasi_reader';

/**
 * DATABASE_URL with the reader's login. Its password is made from DATABASE_URL's, so nothing is
 * kept and every run makes the same one.
 */
function readerUrl(url: URL): URL {
  const reader = new URL(url);
  reader.username = READER;
  reader.password = createHmac('sha256', url.password || 'none')
    .update(`rawasi mcp ${url.username}`)
    .digest('hex');
  return reader;
}

/**
 * The default query: the project's own Prisma client (apps/api/src/generated/prisma), told to read
 * only and to stop after QUERY_SECONDS: the database itself refuses any write. A transaction that
 * only reads still lets a superuser run a program or read and write the server's files (`COPY … TO
 * PROGRAM`, `pg_read_file`, `INTO OUTFILE`), and development databases are used as one: there the
 * query runs as `rawasi_reader`, a login that may read the tables and nothing else.
 */
export function prismaReadOnly(api: string): ReadOnlyQuery {
  return async (databaseUrl, sql) => {
    const load = createRequire(join(api, 'package.json'));
    const { PrismaClient } = load('./src/generated/prisma') as {
      PrismaClient: new (o: { datasourceUrl: string }) => ProjectClient;
    };
    const url = new URL(databaseUrl);
    const mysql = url.protocol === 'mysql:';
    // MySQL is told by the session, not inside a transaction: one connection, so the query is on it.
    if (mysql) url.searchParams.set('connection_limit', '1');
    const using = async <T>(at: URL, work: (prisma: ProjectClient) => Promise<T>): Promise<T> => {
      const prisma = new PrismaClient({ datasourceUrl: at.toString() });
      try {
        return await work(prisma);
      } finally {
        await prisma.$disconnect();
      }
    };
    const reader = readerUrl(url);
    const asReader = await using(url, (prisma) =>
      mysql ? mysqlReader(prisma, url, reader) : postgresReader(prisma, reader),
    );
    return using(asReader ? reader : url, (prisma) =>
      mysql ? readFromMysql(prisma, sql) : readFromPostgres(prisma, sql),
    );
  };
}

/** Makes the reader where this login could reach past the tables; false: it cannot, use it. */
async function postgresReader(prisma: ProjectClient, reader: URL): Promise<boolean> {
  const [me] = await prisma.$queryRawUnsafe<{ reaches: boolean }[]>(
    `SELECT bool_or(rolsuper OR rolname IN ('pg_execute_server_program', 'pg_read_server_files', 'pg_write_server_files')) AS reaches
     FROM pg_roles WHERE pg_has_role(session_user, oid, 'MEMBER')`,
  );
  if (!me?.reaches) return false;
  await prisma.$transaction(async (tx) => {
    // Two queries at once make it once.
    await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('${READER}'))`);
    const found = await tx.$queryRawUnsafe<unknown[]>(
      `SELECT 1 FROM pg_roles WHERE rolname = '${READER}'`,
    );
    await tx.$executeRawUnsafe(
      `${found.length ? 'ALTER' : 'CREATE'} ROLE ${READER} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '${reader.password}'`,
    );
    await tx.$executeRawUnsafe(`GRANT pg_read_all_data TO ${READER}`);
  });
  return true;
}

async function mysqlReader(prisma: ProjectClient, url: URL, reader: URL): Promise<boolean> {
  // Rights over the whole server (FILE, SUPER, CREATE USER…); USAGE is none.
  const over = await prisma.$queryRawUnsafe<unknown[]>(
    `SELECT 1 FROM information_schema.user_privileges
     WHERE privilege_type <> 'USAGE' AND grantee = CONCAT('''', REPLACE(CURRENT_USER(), '@', '''@'''), '''') LIMIT 1`,
  );
  if (!over.length) return false;
  const name = decodeURIComponent(url.pathname.slice(1)).replace(/`/g, '``');
  // In a GRANT, `_` and `%` stand for any letters.
  const database = name.replace(/[_%\\]/g, '\\$&');
  await prisma.$executeRawUnsafe(
    `CREATE USER IF NOT EXISTS '${READER}'@'%' IDENTIFIED BY '${reader.password}'`,
  );
  await prisma.$executeRawUnsafe(`ALTER USER '${READER}'@'%' IDENTIFIED BY '${reader.password}'`);
  await prisma.$executeRawUnsafe(`GRANT SELECT, SHOW VIEW ON \`${database}\`.* TO '${READER}'@'%'`);
  return true;
}

const readFromPostgres = (prisma: ProjectClient, sql: string) =>
  prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
    await tx.$executeRawUnsafe(`SET LOCAL statement_timeout = '${QUERY_SECONDS}s'`);
    return tx.$queryRawUnsafe<unknown[]>(sql);
  });

async function readFromMysql(prisma: ProjectClient, sql: string) {
  await prisma.$executeRawUnsafe('SET SESSION TRANSACTION READ ONLY');
  const [server] = await prisma.$queryRawUnsafe<{ version: string }[]>(
    'SELECT VERSION() AS version',
  );
  // MariaDB's own setting is in seconds, MySQL's in milliseconds.
  await prisma.$executeRawUnsafe(
    /mariadb/i.test(server?.version ?? '')
      ? `SET SESSION max_statement_time = ${QUERY_SECONDS}`
      : `SET SESSION max_execution_time = ${QUERY_SECONDS * 1000}`,
  );
  return prisma.$queryRawUnsafe<unknown[]>(sql);
}

/** The tools `rawasi mcp` serves, over the project at `root`. */
export function devTools(options: DevToolsOptions): DevTool[] {
  const { root } = options;
  const api = join(root, 'apps', 'api');
  const openApi = (): OpenApi => {
    const raw = readText(join(api, 'openapi.json'));
    if (!raw) throw new Error('apps/api/openapi.json is missing: pnpm api:types writes it');
    return JSON.parse(raw) as OpenApi;
  };
  const operations = () =>
    Object.entries(openApi().paths).flatMap(([path, item]) =>
      METHODS.filter((m) => item[m]).map((m) => ({ method: m.toUpperCase(), path, op: item[m]! })),
    );
  const keysOf = (op: Operation) => [
    ...(op['x-permissions']?.all ?? []),
    ...(op['x-permissions']?.any ?? []),
  ];

  return [
    {
      name: 'project_info',
      description:
        'This project: its features, its apps and packages, the @rawasi packages installed (with versions), and its settings (names only, and whether each is set).',
      inputSchema: { type: 'object', properties: {} },
      run: () => {
        const pkg = JSON.parse(readText(join(root, 'package.json')) ?? '{}') as {
          name?: string;
          scripts?: Record<string, string>;
        };
        const env = envOf(join(api, '.env'));
        const example = envOf(join(api, '.env.example'));
        const settings = [...new Set([...Object.keys(example), ...Object.keys(env)])].map(
          (k) => `${k}${env[k] ? ' (set)' : ''}`,
        );
        return Promise.resolve(
          [
            `Project: ${pkg.name ?? '?'}`,
            `Features: ${(projectFeatures(root) ?? ['all']).join(', ')}`,
            `Database: ${databaseName(env.DATABASE_URL)}`,
            `Scripts: ${Object.keys(pkg.scripts ?? {}).join(', ')}`,
            `@rawasi packages: ${installedPackages(root, options.packageDirs)
              .map((p) => `${p.name}@${p.version}`)
              .join(', ')}`,
            `apps/api settings (values never shown): ${settings.join(', ') || 'none'}`,
          ].join('\n'),
        );
      },
    },
    {
      name: 'list_routes',
      description:
        'The API’s routes from apps/api/openapi.json: method, path, operationId, the permissions each needs, and its summary. Filter with `search` (path, operationId, summary or permission).',
      inputSchema: {
        type: 'object',
        properties: { search: { type: 'string', description: 'Part of a path, name or key' } },
      },
      run: (args) => {
        const search = text(args, 'search').toLowerCase();
        const lines = operations()
          .map(
            ({ method, path, op }) =>
              `${method.padEnd(6)} ${path}  ${op.operationId ?? ''}  [${keysOf(op).join(', ') || 'no permission'}]  ${op.summary ?? ''}`,
          )
          .filter((l) => !search || l.toLowerCase().includes(search));
        return Promise.resolve(lines.join('\n') || 'No route matches');
      },
    },
    {
      name: 'route_details',
      description:
        'One route in full: its parameters, request body and answers, every schema written out. Name it by operationId, or by method and path.',
      inputSchema: {
        type: 'object',
        properties: {
          operationId: { type: 'string' },
          method: { type: 'string', description: 'GET, POST…' },
          path: { type: 'string', description: '/api/v1/invoices/{id}' },
        },
      },
      run: (args) => {
        const id = text(args, 'operationId');
        const method = text(args, 'method').toUpperCase();
        const path = text(args, 'path');
        const found = operations().find((o) =>
          id ? o.op.operationId === id : o.method === method && o.path === path,
        );
        if (!found) return Promise.resolve('No such route: list_routes shows them');
        return Promise.resolve(
          JSON.stringify(
            { method: found.method, path: found.path, ...(resolve(found.op, openApi()) as object) },
            null,
            2,
          ),
        );
      },
    },
    {
      name: 'database_schema',
      description:
        'The database’s models from apps/api/prisma/schema.prisma: each model’s table and fields (type, optional, list, attributes). Give `model` for one, in full.',
      inputSchema: {
        type: 'object',
        properties: { model: { type: 'string', description: 'A model’s name: Invoice' } },
      },
      run: (args) => {
        const schema = readText(join(api, 'prisma', 'schema.prisma'));
        if (!schema) return Promise.resolve('apps/api/prisma/schema.prisma is missing');
        const models = parseModels(schema);
        const name = text(args, 'model').toLowerCase();
        if (name) {
          const model = models.find((m) => m.name.toLowerCase() === name);
          return Promise.resolve(model ? model.text : `No model ${name}`);
        }
        return Promise.resolve(
          models
            .map(
              (m) =>
                `${m.name} (${m.table}): ${m.fields
                  .map((f) => `${f.name} ${f.type}${f.list ? '[]' : ''}${f.optional ? '?' : ''}`)
                  .join(', ')}`,
            )
            .join('\n'),
        );
      },
    },
    {
      name: 'database_query',
      description: `Runs one SQL statement on the development database (DATABASE_URL in apps/api/.env), read only: it runs as a login that may only read the tables, and it stops after ${QUERY_SECONDS} seconds. It is written in the project’s own SQL (project_info says which database). At most ${QUERY_ROW_LIMIT} rows come back. Tables are snake_case (database_schema shows each model's).`,
      inputSchema: {
        type: 'object',
        properties: { sql: { type: 'string', description: 'SELECT … (one statement)' } },
        required: ['sql'],
      },
      run: async (args) => {
        const sql = text(args, 'sql').replace(/;\s*$/, '');
        if (!sql) return 'Give the SQL to run';
        if (sql.includes(';')) return 'One statement at a time';
        if (!READS.test(sql)) return 'Only a statement that reads: SELECT, WITH, SHOW, EXPLAIN…';
        const url = envOf(join(api, '.env')).DATABASE_URL;
        if (!url) return 'DATABASE_URL is not set in apps/api/.env';
        const rows = await (options.query ?? prismaReadOnly(api))(url, sql);
        const shown = rows.slice(0, QUERY_ROW_LIMIT);
        return `${rowsJson(shown)}${rows.length > shown.length ? `\n… ${rows.length - shown.length} more rows: narrow the query` : ''}`;
      },
    },
    {
      name: 'permissions',
      description:
        'The permission keys the API’s routes name (resource:action), with how many routes need each, and the catalog’s resources (apps/api/src/common/permissions.ts).',
      inputSchema: { type: 'object', properties: {} },
      run: () => {
        const counts = new Map<string, number>();
        for (const { op } of operations())
          for (const key of keysOf(op)) counts.set(key, (counts.get(key) ?? 0) + 1);
        const catalog = readText(join(api, 'src', 'common', 'permissions.ts')) ?? '';
        const resources = [
          ...catalog.matchAll(
            /resource: '([a-z0-9-]+)',\s*\n\s*label: \{ ar: '([^']*)', en: '([^']*)'/g,
          ),
        ].map(([, r, ar, en]) => `${r}: ${en} / ${ar}`);
        return Promise.resolve(
          [
            'Resources in the catalog:',
            ...resources.map((r) => `  ${r}`),
            '',
            'Keys the routes name:',
            ...[...counts].sort().map(([k, n]) => `  ${k} (${n} route${n === 1 ? '' : 's'})`),
          ].join('\n'),
        );
      },
    },
    {
      name: 'error_codes',
      description:
        'The API’s error codes (apps/api/src/common/error-codes.ts), with what each means. Clients branch on these; new ones are added, never renamed.',
      inputSchema: { type: 'object', properties: {} },
      run: () => {
        const file = readText(join(api, 'src', 'common', 'error-codes.ts'));
        if (!file) return Promise.resolve('apps/api/src/common/error-codes.ts is missing');
        const lines: string[] = [];
        let note = '';
        for (const line of file.split('\n')) {
          const doc = /^\s*\/\*\*\s*(.*?)\s*\*\/\s*$/.exec(line);
          const code = /^\s+([A-Z][A-Z0-9_]+): (?:'[A-Z0-9_]+'|[\w.]+),?\s*$/.exec(line);
          const spread = /^\s+\.\.\.([A-Z_]+),?\s*$/.exec(line);
          if (doc) note = doc[1]!;
          else if (code) {
            lines.push(`${code[1]}${note ? `: ${note}` : ''}`);
            note = '';
          } else if (spread) lines.push(`…every code of ${spread[1]} (from its package)`);
        }
        return Promise.resolve(lines.join('\n'));
      },
    },
    {
      name: 'package_docs',
      description:
        'The documentation of the @rawasi packages installed, at their versions: each one’s README and AI guidelines. Give `package` (zatca, @rawasi/payments) for one, or `search` for the lines that mention something.',
      inputSchema: {
        type: 'object',
        properties: { package: { type: 'string' }, search: { type: 'string' } },
      },
      run: (args) => {
        const wanted = text(args, 'package').replace(/^@rawasi\//, '');
        const search = text(args, 'search').toLowerCase();
        const packages = installedPackages(root, options.packageDirs).filter(
          (p) => !wanted || p.name === `@rawasi/${wanted}`,
        );
        if (packages.length === 0) return Promise.resolve(`No @rawasi/${wanted} installed`);
        const docs = packages.map((p) => ({
          p,
          text: [
            readText(join(p.dir, 'README.md')) ?? '',
            readText(join(p.dir, 'ai', 'guidelines.md')) ?? '',
          ].join('\n\n'),
        }));
        if (!search)
          return Promise.resolve(
            wanted
              ? docs.map((d) => `# ${d.p.name} ${d.p.version}\n\n${d.text}`).join('\n\n')
              : docs.map((d) => `${d.p.name} ${d.p.version}`).join('\n'),
          );
        const hits = docs.flatMap(({ p, text: t }) =>
          t
            .split('\n')
            .map((line, i, all) => ({ line, i, all }))
            .filter(({ line }) => line.toLowerCase().includes(search))
            .map(
              ({ i, all }) =>
                `${p.name} ${p.version}:\n${all.slice(Math.max(0, i - 2), i + 3).join('\n')}`,
            ),
        );
        return Promise.resolve(hits.slice(0, 30).join('\n---\n') || 'Nothing mentions it');
      },
    },
  ];
}

/** What the server tells the AI tool first. */
export const DEV_MCP_INSTRUCTIONS =
  'This is a Rawasi project (NestJS API, React web, Expo phone app). Ask these tools before guessing: project_info for its features and package versions, list_routes and route_details for the API, database_schema and database_query (read only) for the data, permissions and error_codes for its contracts, package_docs for how a @rawasi package is used at the installed version. Change the project with its generators (pnpm rawasi make:module …) and its rules in CLAUDE.md / AGENTS.md.';
