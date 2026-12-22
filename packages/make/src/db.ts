import { spawnSync } from 'node:child_process';
import {
  chownSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { arch, platform } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MakeError } from './write';

/** Where the project keeps its own PostgreSQL: the data, and the server's log beside it. */
export const DATA_DIR = join('.data', 'postgres');
const LOG_FILE = join('.data', 'postgres.log');
const ENV_FILE = join('apps', 'api', '.env');

/** The package that brings PostgreSQL's binaries for this computer (a devDependency of the project). */
const PACKAGE = 'embedded-postgres';

/** The project's database, as its `DATABASE_URL` names it. */
export interface LocalDatabase {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/**
 * Reads a `DATABASE_URL` for the project's own PostgreSQL: it runs on this computer, so the host
 * is 127.0.0.1 or localhost, and it needs a user, a password and a database.
 */
export function parseDatabaseUrl(text: string): LocalDatabase {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    throw new MakeError(`DATABASE_URL is not an address: ${text}`);
  }
  if (url.protocol === 'mysql:')
    throw new MakeError(
      'This project is on MySQL or MariaDB, and rawasi db runs a PostgreSQL: use docker compose up -d --wait, or your own server',
    );
  if (!/^postgres(ql)?:$/.test(url.protocol))
    throw new MakeError('DATABASE_URL is not a postgresql:// address');
  if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost')
    throw new MakeError(
      `DATABASE_URL points to ${url.hostname}: the project's own PostgreSQL runs on this computer (127.0.0.1)`,
    );
  const database = decodeURIComponent(url.pathname.slice(1));
  const user = decodeURIComponent(url.username);
  if (!database || !user || !url.password)
    throw new MakeError(
      'DATABASE_URL needs a user, a password and a database: postgresql://app:app@127.0.0.1:54329/app',
    );
  return {
    host: '127.0.0.1',
    port: Number(url.port || 5432),
    user,
    password: decodeURIComponent(url.password),
    database,
  };
}

/** The `DATABASE_URL` in the API's `.env` (`pnpm db:setup` writes the file). */
export function readDatabase(root: string): LocalDatabase {
  const file = join(root, ENV_FILE);
  if (!existsSync(file)) throw new MakeError(`No ${ENV_FILE}: run pnpm db:setup first`);
  const line = readFileSync(file, 'utf8')
    .split('\n')
    .find((l) => l.startsWith('DATABASE_URL='));
  const value = line
    ?.slice('DATABASE_URL='.length)
    .trim()
    .replace(/^"(.*)"$/, '$1');
  if (!value) throw new MakeError(`Set DATABASE_URL in ${ENV_FILE}`);
  return parseDatabaseUrl(value);
}

/** The platform package `embedded-postgres` installs for this computer. */
export function platformPackage(os: string = platform(), cpu: string = arch()): string {
  const name = os === 'win32' ? 'windows' : os;
  const known: Record<string, string[]> = {
    darwin: ['arm64', 'x64'],
    linux: ['arm64', 'arm', 'ia32', 'ppc64', 'x64'],
    windows: ['x64'],
  };
  if (!known[name]?.includes(cpu))
    throw new MakeError(`No PostgreSQL in ${PACKAGE} for ${os}/${cpu}: use Docker or your own`);
  return `@embedded-postgres/${name}-${cpu}`;
}

interface Binaries {
  initdb: string;
  pg_ctl: string;
  /** node-postgres, which comes with embedded-postgres. */
  pg: PgModule;
}

interface PgClient {
  connect(): Promise<void>;
  query(text: string, values?: unknown[]): Promise<{ rowCount: number | null }>;
  end(): Promise<void>;
}
interface PgModule {
  Client: new (config: Record<string, unknown>) => PgClient;
}

/**
 * The binaries, from the project's own `embedded-postgres` (a devDependency of its root, so in its
 * node_modules): its platform package sits beside it (in pnpm's store), so it is found from there.
 * Their library links are put back first: an install that skipped the package's script leaves
 * them out.
 */
async function binaries(root: string): Promise<Binaries> {
  const installed = join(root, 'node_modules', PACKAGE, 'package.json');
  if (!existsSync(installed))
    throw new MakeError(
      `${PACKAGE} is not installed: pnpm add -D ${PACKAGE} (create-rawasi --db embedded adds it)`,
    );
  const entry = createRequire(installed).resolve(PACKAGE);
  const fromPackage = createRequire(entry);
  const name = platformPackage();
  let platformEntry: string;
  try {
    platformEntry = fromPackage.resolve(name);
  } catch {
    throw new MakeError(`${name} is not installed: run pnpm install again`);
  }
  const packageRoot = resolve(dirname(platformEntry), '..');
  const hydrate = join(packageRoot, 'scripts', 'hydrate-symlinks.js');
  if (existsSync(hydrate)) {
    const links = (await import(pathToFileURL(hydrate).href)) as {
      hydrateSymlinks?: () => Promise<void>;
    };
    await links.hydrateSymlinks?.();
  }
  const bin = (tool: string) =>
    join(packageRoot, 'native', 'bin', platform() === 'win32' ? `${tool}.exe` : tool);
  return { initdb: bin('initdb'), pg_ctl: bin('pg_ctl'), pg: fromPackage('pg') as PgModule };
}

/** Who runs PostgreSQL: it refuses root, so as root it runs as the `postgres` user, if there is one. */
function runAs(): { uid: number; gid: number } | undefined {
  if (typeof process.getuid !== 'function' || process.getuid() !== 0) return undefined;
  const id = (flag: string) => {
    const r = spawnSync('id', [flag, 'postgres'], { encoding: 'utf8' });
    return r.status === 0 ? Number(r.stdout.trim()) : NaN;
  };
  const uid = id('-u');
  const gid = id('-g');
  if (Number.isNaN(uid) || Number.isNaN(gid))
    throw new MakeError(
      'PostgreSQL does not run as root, and there is no postgres user to run it as: run this as your own user, or use Docker',
    );
  return { uid, gid };
}

/** Gives `path` (and what it holds) to `owner`. */
function chownTree(path: string, owner: { uid: number; gid: number }) {
  chownSync(path, owner.uid, owner.gid);
  if (statSync(path).isDirectory())
    for (const entry of readdirSync(path)) chownTree(join(path, entry), owner);
}

function run(file: string, args: string[], owner?: { uid: number; gid: number }) {
  // C messages, whatever the computer's language: they are read back on failure.
  const r = spawnSync(file, args, {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C', LC_MESSAGES: 'C' },
    ...owner,
  });
  return {
    ok: r.status === 0,
    output: `${r.stdout ?? ''}${r.stderr ?? ''}${r.error?.message ?? ''}`,
  };
}

/** Whether something takes connections on 127.0.0.1:`port`. */
export function portTaken(port: number, ms = 1000): Promise<boolean> {
  return new Promise((done) => {
    const socket = connect({ host: '127.0.0.1', port });
    const end = (taken: boolean) => {
      socket.destroy();
      done(taken);
    };
    socket.setTimeout(ms, () => end(false));
    socket.once('connect', () => end(true));
    socket.once('error', () => end(false));
  });
}

const tail = (text: string, lines = 12) => text.trimEnd().split('\n').slice(-lines).join('\n');

export interface DatabaseStatus {
  /** `.data/postgres` holds a database cluster. */
  created: boolean;
  running: boolean;
  /** Where it listens (from DATABASE_URL). */
  port: number;
}

/** Whether the project's PostgreSQL exists and runs. */
export async function dbStatus(root: string): Promise<DatabaseStatus> {
  const db = readDatabase(root);
  const data = join(root, DATA_DIR);
  const created = existsSync(join(data, 'PG_VERSION'));
  if (!created) return { created, running: false, port: db.port };
  const { pg_ctl } = await binaries(root);
  return { created, running: run(pg_ctl, ['status', '-D', data], runAs()).ok, port: db.port };
}

export interface Started {
  /** False when it was running already. */
  started: boolean;
  /** True when this call created the database cluster (the first start). */
  created: boolean;
  port: number;
}

/**
 * Starts the project's PostgreSQL in the background and returns once it takes connections: the
 * first time it creates the cluster in `.data/postgres` (DATABASE_URL's user and password) and its
 * database. It listens on 127.0.0.1 only. Running already: nothing to do but make sure the
 * database is there.
 */
export async function dbStart(root: string): Promise<Started> {
  const db = readDatabase(root);
  const bins = await binaries(root);
  const owner = runAs();
  const data = join(root, DATA_DIR);
  const log = join(root, LOG_FILE);

  const running =
    existsSync(join(data, 'PG_VERSION')) && run(bins.pg_ctl, ['status', '-D', data], owner).ok;
  let created = false;
  if (!running) {
    if (await portTaken(db.port))
      throw new MakeError(
        `Port ${db.port} is taken by another program (another project's database?): stop it, or put another port in DATABASE_URL (${ENV_FILE})`,
      );
    mkdirSync(data, { recursive: true });
    if (owner) chownTree(join(root, '.data'), owner);
    if (!existsSync(join(data, 'PG_VERSION'))) {
      // The password goes in through a file, never on a command line; gone once read.
      const passwordFile = join(root, '.data', 'initdb-password');
      writeFileSync(passwordFile, `${db.password}\n`, { mode: 0o600 });
      if (owner) chownSync(passwordFile, owner.uid, owner.gid);
      try {
        const init = run(
          bins.initdb,
          [
            '-D',
            data,
            '-U',
            db.user,
            `--pwfile=${passwordFile}`,
            '--auth=scram-sha-256',
            '--encoding=UTF8',
            '--locale=C',
          ],
          owner,
        );
        if (!init.ok) {
          rmSync(data, { recursive: true, force: true });
          throw new MakeError(`initdb failed:\n${tail(init.output)}`);
        }
      } finally {
        rmSync(passwordFile, { force: true });
      }
      created = true;
    }
    const start = run(
      bins.pg_ctl,
      [
        'start',
        '-D',
        data,
        '-l',
        log,
        '-w',
        '-t',
        '60',
        '-o',
        `-p ${db.port} -c listen_addresses=127.0.0.1`,
      ],
      owner,
    );
    if (!start.ok) {
      const logged = existsSync(log) ? readFileSync(log, 'utf8') : '';
      throw new MakeError(`PostgreSQL did not start:\n${tail(`${start.output}\n${logged}`)}`);
    }
  }
  await ensureDatabase(bins.pg, db);
  return { started: !running, created, port: db.port };
}

/** Creates DATABASE_URL's database when the cluster does not have it yet. */
async function ensureDatabase(pg: PgModule, db: LocalDatabase) {
  const client = new pg.Client({
    host: db.host,
    port: db.port,
    user: db.user,
    password: db.password,
    database: 'postgres',
  });
  await client.connect();
  try {
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [db.database]);
    if (!found.rowCount) await client.query(`CREATE DATABASE "${db.database.replace(/"/g, '""')}"`);
  } finally {
    await client.end();
  }
}

/** Stops the project's PostgreSQL (its data stays). Returns false when it was not running. */
export async function dbStop(root: string): Promise<boolean> {
  const data = join(root, DATA_DIR);
  if (!existsSync(join(data, 'PG_VERSION'))) return false;
  const { pg_ctl } = await binaries(root);
  const owner = runAs();
  if (!run(pg_ctl, ['status', '-D', data], owner).ok) return false;
  const stop = run(pg_ctl, ['stop', '-D', data, '-m', 'fast', '-w'], owner);
  if (!stop.ok) throw new MakeError(`PostgreSQL did not stop:\n${tail(stop.output)}`);
  return true;
}
