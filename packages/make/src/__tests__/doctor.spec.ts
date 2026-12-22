import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  atLeast,
  checkProject,
  databaseMode,
  formatChecks,
  readEnvFile,
  type DoctorProbes,
} from '../index';

const KEYS = 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=';
const GOOD_ENV = [
  'DATABASE_URL=postgresql://app:app@127.0.0.1:54329/app',
  `JWT_SECRET=${'x'.repeat(48)}`,
  `ENCRYPTION_KEYS=${KEYS}`,
  'ADMIN_PASSWORD="secret"',
  '',
].join('\n');

describe('rawasi doctor', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const project = (o: {
    env?: string;
    installed?: boolean;
    client?: boolean;
    mode?: string;
    provider?: string;
  }) => {
    const root = mkdtempSync(join(tmpdir(), 'make-doctor-'));
    dirs.push(root);
    mkdirSync(join(root, 'apps/api'), { recursive: true });
    mkdirSync(join(root, 'apps/web'));
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        engines: { node: '>=22.12' },
        scripts: { 'db:setup': `node scripts/setup.mjs${o.mode ?? ' --embedded'}` },
      }),
    );
    if (o.installed !== false) mkdirSync(join(root, 'node_modules'));
    if (o.env !== undefined) writeFileSync(join(root, 'apps/api/.env'), o.env);
    if (o.provider) {
      mkdirSync(join(root, 'apps/api/prisma'));
      writeFileSync(
        join(root, 'apps/api/prisma/schema.prisma'),
        `datasource db {\n  provider = "${o.provider}"\n  url      = env("DATABASE_URL")\n}\n`,
      );
    }
    if (o.client !== false)
      mkdirSync(join(root, 'apps/api/src/generated/prisma'), { recursive: true });
    return root;
  };
  const probes = (o: Partial<DoctorProbes> & { open?: number[] } = {}): DoctorProbes => ({
    nodeVersion: '24.1.0',
    has: () => true,
    reachable: (_host, port) => Promise.resolve((o.open ?? [54329]).includes(port)),
    migrationsApplied: () => true,
    ...o,
  });
  const byName = (checks: Awaited<ReturnType<typeof checkProject>>, name: string) =>
    checks.find((c) => c.name === name);

  it('finds nothing to fix in a project that is ready', async () => {
    const checks = await checkProject(project({ env: GOOD_ENV }), probes());
    expect(checks.filter((c) => c.status !== 'ok')).toEqual([]);
    expect(formatChecks(checks)).toMatch(/Everything is in place: pnpm dev$/);
  });

  it('names old Node, missing pnpm and packages, each with its fix', async () => {
    const checks = await checkProject(
      project({ env: GOOD_ENV, installed: false }),
      probes({ nodeVersion: '20.11.0', has: () => false }),
    );
    expect(byName(checks, 'Node')?.status).toBe('fail');
    expect(byName(checks, 'Node')?.fix).toMatch(/Node 24/);
    expect(byName(checks, 'pnpm')).toMatchObject({ status: 'fail', fix: 'npm install -g pnpm' });
    expect(byName(checks, 'Packages')).toMatchObject({ status: 'fail', fix: 'pnpm install' });
  });

  it('stops at a missing .env, and names each empty secret', async () => {
    const none = await checkProject(project({}), probes());
    expect(none.at(-1)).toMatchObject({ name: 'apps/api/.env', status: 'fail' });
    expect(none.at(-1)?.fix).toMatch(/db:setup/);
    const empty = await checkProject(
      project({
        env: 'DATABASE_URL=postgresql://a:b@127.0.0.1:54329/c\nJWT_SECRET=short\nENCRYPTION_KEYS=\n',
      }),
      probes(),
    );
    expect(byName(empty, 'apps/api/.env')?.detail).toMatch(/JWT_SECRET.*ENCRYPTION_KEYS/);
    expect(byName(empty, 'First administrator')?.status).toBe('warn');
  });

  it('tells how to start the database the way the project runs it', async () => {
    for (const [mode, fix] of [
      [' --embedded', 'pnpm db:start'],
      [' --docker', /docker compose/],
      ['', /your database server/],
    ] as const) {
      const checks = await checkProject(project({ env: GOOD_ENV, mode }), probes({ open: [] }));
      expect(byName(checks, 'Database')?.status).toBe('fail');
      expect(byName(checks, 'Database')?.fix).toMatch(fix);
      expect(byName(checks, 'Tables')).toBeUndefined();
    }
  });

  it('looks for MySQL on its own port, and names an address of another database', async () => {
    const at = (address: string) => GOOD_ENV.replace(/postgresql:.*/, address);
    const mysql = await checkProject(
      project({ env: at('mysql://root:app@localhost/app'), provider: 'mysql', mode: ' --docker' }),
      probes({ open: [3306] }),
    );
    expect(byName(mysql, 'Database')).toMatchObject({
      status: 'ok',
      detail: 'answers at localhost:3306 (docker)',
    });
    const other = await checkProject(
      project({ env: at('mysql://root:app@localhost/app'), provider: 'postgresql' }),
      probes({ open: [3306] }),
    );
    expect(byName(other, 'Database')).toEqual({
      name: 'Database',
      status: 'fail',
      detail: 'DATABASE_URL is a mysql:// address, and this project is for PostgreSQL',
      fix: 'postgresql://user:password@host:5432/database in apps/api/.env',
    });
    expect(byName(other, 'Tables')).toBeUndefined();
    const broken = await checkProject(
      project({ env: at('localhost'), provider: 'mysql' }),
      probes(),
    );
    expect(byName(broken, 'Database')?.fix).toBe(
      'mysql://user:password@host:3306/database in apps/api/.env',
    );
  });

  it('names a MariaDB that refuses writes made together, as it comes', async () => {
    const env = GOOD_ENV.replace(/postgresql:.*/, 'mysql://root:app@localhost/app');
    const root = project({ env, provider: 'mysql', mode: '' });
    const asked: string[] = [];
    const server = (settings: Record<string, string>) =>
      probes({
        open: [3306],
        query: (_api, url, sql) => {
          asked.push(`${url} ${sql}`);
          return Promise.resolve(
            Object.entries(settings).map(([Variable_name, Value]) => ({ Variable_name, Value })),
          );
        },
      });
    const asItComes = { innodb_snapshot_isolation: 'ON', tx_isolation: 'REPEATABLE-READ' };
    expect(byName(await checkProject(root, server(asItComes)), 'Transactions')).toMatchObject({
      status: 'warn',
      fix: expect.stringContaining('transaction-isolation = READ-COMMITTED') as string,
    });
    expect(asked[0]).toMatch(/^mysql:\/\/root:app@localhost\/app SHOW VARIABLES/);
    for (const settings of [
      { ...asItComes, tx_isolation: 'READ-COMMITTED' },
      { ...asItComes, innodb_snapshot_isolation: 'OFF' },
      {},
    ])
      expect(byName(await checkProject(root, server(settings)), 'Transactions')).toBeUndefined();
    // A server that does not answer the question says nothing of it.
    const silent = probes({ open: [3306], query: () => Promise.reject(new Error('denied')) });
    expect(byName(await checkProject(root, silent), 'Transactions')).toBeUndefined();
  });

  it('names tables not made yet, a client not generated and ports taken', async () => {
    const checks = await checkProject(
      project({ env: GOOD_ENV, client: false }),
      probes({ migrationsApplied: () => false, open: [54329, 5173] }),
    );
    expect(byName(checks, 'Tables')?.status).toBe('fail');
    expect(byName(checks, 'Prisma client')?.status).toBe('fail');
    expect(byName(checks, 'Port 5173')?.status).toBe('warn');
    expect(byName(checks, 'Port 3000')).toBeUndefined();
    expect(formatChecks(checks)).toMatch(/2 to fix/);
  });
});

describe('its helpers', () => {
  it('reads a .env, quotes off, comments skipped', () => {
    expect(readEnvFile('# x\nA=1\nB="two words"\n\nC=\n')).toEqual({
      A: '1',
      B: 'two words',
      C: '',
    });
  });

  it('compares versions', () => {
    expect(atLeast('22.12.0', '22.12')).toBe(true);
    expect(atLeast('v24.0.1', '22.12')).toBe(true);
    expect(atLeast('22.11.9', '22.12')).toBe(false);
  });

  it('reads where the database runs from db:setup', () => {
    expect(databaseMode({ 'db:setup': 'node scripts/setup.mjs --embedded' })).toBe('embedded');
    expect(databaseMode({ 'db:setup': 'node scripts/setup.mjs --docker' })).toBe('docker');
    expect(databaseMode({ 'db:setup': 'node scripts/setup.mjs' })).toBe('local');
    expect(databaseMode(undefined)).toBe('local');
  });
});
