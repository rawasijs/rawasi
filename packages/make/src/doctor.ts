import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { schemaEngine, type SqlEngine } from './engine';

/** One finding: what was checked, how it stands, and the command or edit that fixes it. */
export interface Check {
  name: string;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
  fix?: string;
}

/** What the checks need from the machine, passed in (tests give fakes). */
export interface DoctorProbes {
  /** `process.versions.node`. */
  nodeVersion: string;
  /** Whether a command answers `--version`. */
  has(cmd: string): boolean;
  /** Whether something takes connections on host:port. */
  reachable(host: string, port: number): Promise<boolean>;
  /** Whether the API's migrations are all applied (`prisma migrate status`); undefined: unknown. */
  migrationsApplied(api: string): boolean | undefined;
  /** Reads from the project's database with its own Prisma client; left out: what needs it is not checked. */
  query?(api: string, url: string, sql: string): Promise<unknown[]>;
}

/** Where the project's database runs, read from its root scripts. */
export type DatabaseMode = 'embedded' | 'docker' | 'local';

/** `KEY=value` lines of a .env file, the value's quotes taken off; comments and blanks skipped. */
export function readEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m) out[m[1]!] = m[2]!.trim().replace(/^"(.*)"$/, '$1');
  }
  return out;
}

/** `22.12.0` ≥ `22.12`? */
export function atLeast(version: string, minimum: string): boolean {
  const a = version.replace(/^v/, '').split('.').map(Number);
  const b = minimum.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return true;
}

/** Where the project's database runs: its `db:setup` script says so. */
export function databaseMode(scripts: Record<string, string> | undefined): DatabaseMode {
  const setup = scripts?.['db:setup'] ?? '';
  if (setup.includes('--embedded')) return 'embedded';
  if (setup.includes('--docker')) return 'docker';
  return 'local';
}

const START: Record<DatabaseMode, string> = {
  embedded: 'pnpm db:start',
  docker: 'docker compose up -d --wait (Docker Desktop running)',
  local: 'start your database server, or fix DATABASE_URL in apps/api/.env',
};

/** What a project's DATABASE_URL looks like, by the database its schema is for. */
const ADDRESS: Record<SqlEngine, { name: string; protocol: RegExp; port: number; url: string }> = {
  postgresql: {
    name: 'PostgreSQL',
    protocol: /^postgres(ql)?:$/,
    port: 5432,
    url: 'postgresql://user:password@host:5432/database',
  },
  mysql: {
    name: 'MySQL or MariaDB',
    protocol: /^mysql:$/,
    port: 3306,
    url: 'mysql://user:password@host:3306/database',
  },
};

/**
 * Whether this server refuses one of two writes to a record made at the same moment, as MariaDB
 * 11.6 and newer do as they come.
 */
async function refusesWrites(read: (sql: string) => Promise<unknown[]>): Promise<boolean> {
  const rows = (await read(
    "SHOW VARIABLES WHERE Variable_name IN ('innodb_snapshot_isolation', 'tx_isolation')",
  ).catch(() => [])) as { Variable_name: string; Value: string }[];
  const setting = (name: string) => rows.find((r) => r.Variable_name === name)?.Value;
  return (
    setting('innodb_snapshot_isolation') === 'ON' && setting('tx_isolation') !== 'READ-COMMITTED'
  );
}

/**
 * Checks what a project needs to run, in the order a person fixes it: Node and pnpm, the
 * packages, the API's settings, the database (running, its tables), the generated client and the
 * app ports. Each problem names its fix.
 */
export async function checkProject(root: string, probe: DoctorProbes): Promise<Check[]> {
  const checks: Check[] = [];
  const add = (c: Check) => checks.push(c);
  const pkgFile = join(root, 'package.json');
  const pkg = existsSync(pkgFile)
    ? (JSON.parse(readFileSync(pkgFile, 'utf8')) as {
        engines?: { node?: string };
        scripts?: Record<string, string>;
      })
    : {};

  const minimum = /(\d+(?:\.\d+)*)/.exec(pkg.engines?.node ?? '')?.[1] ?? '22.12';
  add(
    atLeast(probe.nodeVersion, minimum)
      ? { name: 'Node', status: 'ok', detail: probe.nodeVersion }
      : {
          name: 'Node',
          status: 'fail',
          detail: `${probe.nodeVersion}, the project needs ${minimum} or later`,
          fix: 'Install Node 24 (https://nodejs.org) or: nvm install 24',
        },
  );
  add(
    probe.has('pnpm')
      ? { name: 'pnpm', status: 'ok', detail: 'installed' }
      : { name: 'pnpm', status: 'fail', detail: 'not installed', fix: 'npm install -g pnpm' },
  );
  add(
    existsSync(join(root, 'node_modules'))
      ? { name: 'Packages', status: 'ok', detail: 'installed' }
      : { name: 'Packages', status: 'fail', detail: 'not installed', fix: 'pnpm install' },
  );

  const api = join(root, 'apps/api');
  const envFile = join(api, '.env');
  if (!existsSync(envFile)) {
    add({
      name: 'apps/api/.env',
      status: 'fail',
      detail: 'missing',
      fix: 'pnpm db:setup (it writes one with fresh secrets)',
    });
    return checks;
  }
  const env = readEnvFile(readFileSync(envFile, 'utf8'));
  const problems = [
    (env.JWT_SECRET ?? '').length < 32 && 'JWT_SECRET (32+ characters: openssl rand -base64 48)',
    !/^[A-Za-z0-9_-]+:[A-Za-z0-9+/]{43}=/.test(env.ENCRYPTION_KEYS ?? '') &&
      'ENCRYPTION_KEYS (k1: and 32 random bytes in base64: echo "k1:$(openssl rand -base64 32)")',
    !env.DATABASE_URL && 'DATABASE_URL',
  ].filter((x): x is string => Boolean(x));
  add(
    problems.length
      ? {
          name: 'apps/api/.env',
          status: 'fail',
          detail: `not set: ${problems.join('; ')}`,
          fix: 'Set them in apps/api/.env (or delete it and run pnpm db:setup for fresh ones)',
        }
      : { name: 'apps/api/.env', status: 'ok', detail: 'its secrets are set' },
  );
  if (!env.ADMIN_PASSWORD)
    add({
      name: 'First administrator',
      status: 'warn',
      detail: 'ADMIN_PASSWORD is empty: pnpm db:seed cannot make the first administrator',
      fix: 'Set ADMIN_PASSWORD in apps/api/.env, then pnpm db:seed',
    });

  const mode = databaseMode(pkg.scripts);
  const schemaFile = join(api, 'prisma/schema.prisma');
  const engine = existsSync(schemaFile)
    ? schemaEngine(readFileSync(schemaFile, 'utf8'))
    : 'postgresql';
  const address = ADDRESS[engine];
  let url: URL | undefined;
  try {
    url = env.DATABASE_URL ? new URL(env.DATABASE_URL) : undefined;
  } catch {
    add({
      name: 'Database',
      status: 'fail',
      detail: `DATABASE_URL is not an address: ${env.DATABASE_URL}`,
      fix: `${address.url} in apps/api/.env`,
    });
  }
  if (url && !address.protocol.test(url.protocol)) {
    // Another database is another schema and other migrations, never only another address.
    add({
      name: 'Database',
      status: 'fail',
      detail: `DATABASE_URL is a ${url.protocol}// address, and this project is for ${address.name}`,
      fix: `${address.url} in apps/api/.env`,
    });
    url = undefined;
  }
  if (url) {
    const port = Number(url.port || address.port);
    const up = await probe.reachable(url.hostname, port);
    add(
      up
        ? { name: 'Database', status: 'ok', detail: `answers at ${url.hostname}:${port} (${mode})` }
        : {
            name: 'Database',
            status: 'fail',
            detail: `nothing answers at ${url.hostname}:${port} (${mode})`,
            fix: START[mode],
          },
    );
    if (up) {
      const applied = probe.migrationsApplied(api);
      if (applied === false)
        add({
          name: 'Tables',
          status: 'fail',
          detail: 'migrations not applied yet',
          fix: 'pnpm db:setup (or pnpm db:migrate after changing the schema)',
        });
      else if (applied) add({ name: 'Tables', status: 'ok', detail: 'every migration applied' });
      const at = env.DATABASE_URL!;
      const read = (sql: string) => probe.query?.(api, at, sql) ?? Promise.resolve([]);
      if (engine === 'mysql' && (await refusesWrites(read)))
        add({
          name: 'Transactions',
          status: 'warn',
          detail: 'this MariaDB refuses one of two writes to a record made at the same moment',
          fix: 'transaction-isolation = READ-COMMITTED under [mysqld] in its settings, then restart it',
        });
    }
  }

  add(
    existsSync(join(api, 'src/generated/prisma'))
      ? { name: 'Prisma client', status: 'ok', detail: 'generated' }
      : {
          name: 'Prisma client',
          status: 'fail',
          detail: 'not generated',
          fix: 'pnpm db:setup (or pnpm --filter ./apps/api exec prisma generate)',
        },
  );

  const apiPort = Number(env.PORT || 3000);
  const ports: [string, number][] = [
    ['API', apiPort],
    ...(existsSync(join(root, 'apps/web')) ? [['web', 5173] as [string, number]] : []),
    ...(existsSync(join(root, 'apps/site')) ? [['site', 5174] as [string, number]] : []),
  ];
  for (const [name, port] of ports)
    if (await probe.reachable('127.0.0.1', port))
      add({
        name: `Port ${port}`,
        status: 'warn',
        detail: `taken (the ${name} uses it): fine if it is this project running`,
        fix: `Stop what uses it, or change the ${name}'s port`,
      });
  return checks;
}

/** The report as lines: ✓, ! or ✗, then each fix under its problem. */
export function formatChecks(checks: readonly Check[]): string {
  const mark = { ok: '✓', warn: '!', fail: '✗' } as const;
  const width = Math.max(...checks.map((c) => c.name.length));
  const lines = checks.flatMap((c) => [
    `${mark[c.status]} ${c.name.padEnd(width)}  ${c.detail}`,
    ...(c.fix && c.status !== 'ok' ? [`  ${' '.repeat(width)}  → ${c.fix}`] : []),
  ]);
  const failed = checks.filter((c) => c.status === 'fail').length;
  lines.push(
    '',
    failed ? `${failed} to fix, the first one first.` : 'Everything is in place: pnpm dev',
  );
  return lines.join('\n');
}
