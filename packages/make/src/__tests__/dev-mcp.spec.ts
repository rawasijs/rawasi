import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it, vi } from 'vitest';
import { devTools, prismaReadOnly, QUERY_ROW_LIMIT } from '../dev-mcp';
import { devMcpServer } from '../dev-mcp-server';

const STARTER_API = join(__dirname, '..', '..', '..', '..', 'templates', 'monorepo', 'apps', 'api');
const DB = process.env.MAKE_TEST_DATABASE_URL;

function put(root: string, path: string, text: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

/** A small project: its document, schema, codes, catalog, settings and one package. */
function project() {
  const root = mkdtempSync(join(tmpdir(), 'rawasi-mcp-'));
  put(
    root,
    'package.json',
    JSON.stringify({ name: 'acme', scripts: { dev: 'x' }, rawasi: { features: ['accounts'] } }),
  );
  put(root, 'pnpm-workspace.yaml', 'packages:\n  - apps/*\n');
  put(root, 'apps/api/package.json', '{"name":"@acme/api"}');
  put(root, 'apps/api/.env.example', 'DATABASE_URL=\nJWT_SECRET=\nAI_API_KEY=\n');
  put(root, 'apps/api/.env', 'DATABASE_URL=postgresql://x@localhost/acme\nJWT_SECRET=s3cret\n');
  put(
    root,
    'apps/api/openapi.json',
    JSON.stringify({
      paths: {
        '/api/v1/invoices': {
          get: {
            operationId: 'Invoices_list',
            summary: 'Invoices, newest first',
            'x-permissions': { all: ['invoices:view'] },
          },
          post: {
            operationId: 'Invoices_create',
            summary: 'A draft',
            'x-permissions': { all: ['invoices:create'] },
            requestBody: {
              content: { 'application/json': { schema: { $ref: '#/components/schemas/SaveDto' } } },
            },
          },
        },
        '/api/v1/health': { get: { operationId: 'Health_live' } },
      },
      components: {
        schemas: { SaveDto: { type: 'object', properties: { amount: { type: 'integer' } } } },
      },
    }),
  );
  put(
    root,
    'apps/api/prisma/schema.prisma',
    'model Invoice {\n  id     String  @id\n  amount Int\n  notes  String?\n\n  @@map("invoices")\n}\n',
  );
  put(
    root,
    'apps/api/src/common/error-codes.ts',
    "export const ERROR_CODES = {\n  ...BASE_ERROR_CODES,\n  /** An issued invoice never changes. */\n  INVOICE_ISSUED: 'INVOICE_ISSUED',\n  NO_NOTE: 'NO_NOTE',\n} as const;\n",
  );
  put(
    root,
    'apps/api/src/common/permissions.ts',
    "  {\n    resource: 'invoices',\n    label: { ar: 'الفواتير', en: 'Invoices' },\n",
  );
  put(
    root,
    'apps/api/node_modules/@rawasi/zatca/package.json',
    '{"name":"@rawasi/zatca","version":"9.1.0"}',
  );
  put(root, 'apps/api/node_modules/@rawasi/zatca/ai/guidelines.md', 'Sign in the transaction.\n');
  put(root, 'apps/api/node_modules/@rawasi/zatca/README.md', '# zatca\n\nConnect with the OTP.\n');
  return root;
}

const tool = (root: string, name: string, query?: Parameters<typeof devTools>[0]['query']) =>
  devTools({ root, query }).find((t) => t.name === name)!;

describe('rawasi mcp’s tools', () => {
  it('describes the project without ever showing a setting’s value', async () => {
    const out = await tool(project(), 'project_info').run({});
    expect(out).toContain('Project: acme');
    expect(out).toContain('Features: accounts');
    expect(out).toContain('Database: PostgreSQL');
    expect(out).not.toContain('localhost');
    expect(out).toContain('@rawasi/zatca@9.1.0');
    expect(out).toContain('JWT_SECRET (set)');
    expect(out).toMatch(/AI_API_KEY(,|$)/);
    expect(out).not.toContain('s3cret');
  });

  it('lists the routes with their permissions, and gives one in full', async () => {
    const root = project();
    const all = await tool(root, 'list_routes').run({});
    expect(all).toContain(
      'GET    /api/v1/invoices  Invoices_list  [invoices:view]  Invoices, newest first',
    );
    expect(all).toContain('[no permission]');
    expect(await tool(root, 'list_routes').run({ search: 'create' })).not.toContain(
      'Invoices_list',
    );
    const one = JSON.parse(
      await tool(root, 'route_details').run({ operationId: 'Invoices_create' }),
    ) as {
      requestBody: { content: { 'application/json': { schema: unknown } } };
    };
    expect(one.requestBody.content['application/json'].schema).toEqual({
      type: 'object',
      properties: { amount: { type: 'integer' } },
    });
    expect(await tool(root, 'route_details').run({ method: 'get', path: '/nope' })).toMatch(
      /No such/,
    );
  });

  it('shows the models, the permissions, the error codes and the packages’ docs', async () => {
    const root = project();
    expect(await tool(root, 'database_schema').run({})).toBe(
      'Invoice (invoices): id String, amount Int, notes String?',
    );
    expect(await tool(root, 'database_schema').run({ model: 'invoice' })).toContain(
      '@@map("invoices")',
    );
    const permissions = await tool(root, 'permissions').run({});
    expect(permissions).toContain('invoices: Invoices / الفواتير');
    expect(permissions).toContain('invoices:create (1 route)');
    expect(await tool(root, 'error_codes').run({})).toBe(
      [
        '…every code of BASE_ERROR_CODES (from its package)',
        'INVOICE_ISSUED: An issued invoice never changes.',
        'NO_NOTE',
      ].join('\n'),
    );
    expect(await tool(root, 'package_docs').run({})).toBe('@rawasi/zatca 9.1.0');
    expect(await tool(root, 'package_docs').run({ package: 'zatca' })).toContain(
      'Sign in the transaction.',
    );
    expect(await tool(root, 'package_docs').run({ search: 'otp' })).toContain(
      'Connect with the OTP.',
    );
  });

  it('queries the development database, one statement, at most a page of rows', async () => {
    const query = vi
      .fn()
      .mockResolvedValue(Array.from({ length: QUERY_ROW_LIMIT + 5 }, (_, i) => ({ n: BigInt(i) })));
    const run = tool(project(), 'database_query', query);
    const out = await run.run({ sql: 'SELECT n FROM t;' });
    expect(query).toHaveBeenCalledWith('postgresql://x@localhost/acme', 'SELECT n FROM t');
    expect(out).toContain('"n": "0"');
    expect(out).toContain('… 5 more rows');
    expect(await run.run({ sql: 'SELECT 1; DELETE FROM t' })).toBe('One statement at a time');
    expect(await run.run({ sql: "COPY (SELECT 1) TO PROGRAM 'id'" })).toMatch(/Only a statement/);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('serves them over MCP, each marked read only', async () => {
    const server = devMcpServer(devTools({ root: project() }), '1.0.0');
    const client = new Client({ name: 'test', version: '1' });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(a), client.connect(b)]);
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toContain('database_query');
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
    const answer = await client.callTool({ name: 'list_routes', arguments: { search: 'health' } });
    expect(JSON.stringify(answer.content)).toContain('Health_live');
    const unknown = await client.callTool({ name: 'nope', arguments: {} });
    expect(unknown.isError).toBe(true);
    await client.close();
  });

  it.runIf(DB)('lets PostgreSQL refuse any write', async () => {
    const query = prismaReadOnly(STARTER_API);
    expect(await query(DB!, 'SELECT 1 AS n')).toEqual([{ n: 1 }]);
    await expect(query(DB!, 'CREATE TABLE mcp_should_not_exist (id int)')).rejects.toThrow(
      /read-only/,
    );
  });

  it.runIf(DB)('never lets a query run a program or reach the server’s files', async () => {
    const query = prismaReadOnly(STARTER_API);
    for (const sql of [
      "COPY (SELECT 1) TO PROGRAM 'true'",
      "COPY (SELECT 1) TO '/tmp/rawasi-mcp-should-not-exist'",
      "SELECT pg_read_file('/etc/hostname')",
      `SELECT set_config('role', '${new URL(DB!).username}', true)`,
    ])
      await expect(query(DB!, sql), sql).rejects.toThrow(/permission denied/);
    expect(await query(DB!, 'SELECT current_user::text AS me')).toEqual([{ me: 'rawasi_reader' }]);
    // Several at once make one login.
    await Promise.all([1, 2, 3].map(() => query(DB!, 'SELECT 1 AS n')));
  });
});
