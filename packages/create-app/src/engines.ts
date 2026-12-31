import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { settleBlocks } from './blocks';
import { CreateAppError } from './errors';

/**
 * The database a project is on: its schema and its migrations are written for it, so it is chosen
 * when the project is made. MariaDB takes MySQL's: only the server differs.
 */
export type Engine = 'postgresql' | 'mysql' | 'mariadb';

/**
 * Where the project's database runs in development: `embedded` (the project's own PostgreSQL, from
 * the `embedded-postgres` package: no Docker, nothing installed; `rawasi db start`), `docker` (the
 * starter's docker-compose.yml, with Mailpit for emails) or `local` (one the developer runs, at
 * their `DATABASE_URL`).
 */
export type Database = 'embedded' | 'docker' | 'local';
export const DATABASES: readonly Database[] = ['embedded', 'docker', 'local'];

interface EngineFacts {
  /** What people call it. */
  label: string;
  /** Where it can run in development, the first by default: only PostgreSQL comes inside a project. */
  databases: readonly Database[];
  /** What its addresses start with. */
  protocol: RegExp;
  /** The port its container listens on, and the starter gives it on this computer. */
  port: number;
  /** Which of `Ports` moves it, when something here holds that port. */
  portKey: 'postgres' | 'mysql';
  /** The container's address as docker-compose.yml and CI make it, up to the database's name. */
  docker: string;
  /** The usual address of one installed on this computer, up to the database's name. */
  local: string;
  /** Its schema and migrations, inside `apps/api/prisma` (none: they are the starter's own). */
  variant?: string;
}

/** Another database is one more entry here, its blocks in the starter's files and its variant. */
export const ENGINES: Readonly<Record<Engine, EngineFacts>> = {
  postgresql: {
    label: 'PostgreSQL',
    databases: ['embedded', 'docker', 'local'],
    protocol: /^postgres(ql)?:$/,
    port: 5432,
    portKey: 'postgres',
    docker: 'postgresql://app:app@127.0.0.1:5432/',
    local: 'postgresql://postgres:postgres@localhost:5432/',
  },
  mysql: {
    label: 'MySQL',
    databases: ['docker', 'local'],
    protocol: /^mysql:$/,
    port: 3306,
    portKey: 'mysql',
    // root: `prisma migrate dev` makes a database of its own to try each new migration on.
    docker: 'mysql://root:app@127.0.0.1:3306/',
    local: 'mysql://root:root@localhost:3306/',
    variant: 'mysql',
  },
  mariadb: {
    label: 'MariaDB',
    databases: ['docker', 'local'],
    protocol: /^mysql:$/,
    port: 3306,
    portKey: 'mysql',
    docker: 'mysql://root:app@127.0.0.1:3306/',
    local: 'mysql://root:root@localhost:3306/',
    variant: 'mysql',
  },
};
export const ENGINE_NAMES = Object.keys(ENGINES) as Engine[];

/** `--engine` as typed. */
export function parseEngine(text: string): Engine {
  const name = text.trim().toLowerCase();
  const engine = name === 'postgres' ? 'postgresql' : name;
  if (!(ENGINE_NAMES as string[]).includes(engine))
    throw new CreateAppError(`"${text}" is not a database: choose from ${ENGINE_NAMES.join(', ')}`);
  return engine as Engine;
}

/** An address, when it names a server and a database. */
function address(text: string): URL | undefined {
  try {
    const url = new URL(text.trim());
    return url.hostname !== '' && url.pathname.length > 1 ? url : undefined;
  } catch {
    return undefined;
  }
}

/** Whether `text` is an address Prisma takes for this database: `postgresql://user:pass@host:5432/db`. */
export const isDatabaseUrl = (text: string, engine: Engine = 'postgresql'): boolean =>
  ENGINES[engine].protocol.test(address(text)?.protocol ?? '');

/**
 * The database an address belongs to; undefined when it is none's. MariaDB's looks like MySQL's:
 * it has to be said.
 */
export const engineOf = (text: string): Engine | undefined =>
  ENGINE_NAMES.find((e) => isDatabaseUrl(text, e));

/** A database of the project's own name on this computer's server: `acme-app` → `acme_app`. */
export function defaultDatabaseUrl(name: string, engine: Engine = 'postgresql'): string {
  const bare = name.includes('/') ? name.slice(name.indexOf('/') + 1) : name;
  const db = bare.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'app';
  return `${ENGINES[engine].local}${db}`;
}

/** Where the project's database runs: the one asked for, refused when it cannot run there. */
export function databaseOf(engine: Engine, database: Database | undefined): Database {
  const { label, databases } = ENGINES[engine];
  if (database && !databases.includes(database))
    throw new CreateAppError(
      `${label} does not come inside a project as PostgreSQL does: choose ${databases.join(' or ')}`,
    );
  return database ?? databases[0]!;
}

/** Whether a file's comments start with `#`: YAML, .env files, shell scripts, Dockerfiles. */
const HASH = /\.(ya?ml|example|sh|Dockerfile)$/;

/**
 * A starter's file with its `rawasi:engine <name>` blocks settled (`mysql|mariadb`: for either).
 * The starter itself runs on PostgreSQL: where a comment starts with `#`, the blocks of another
 * database are commented out in it, and a project on that database gets their lines without it.
 */
export function settleEngine(text: string, engine: Engine, file = 'the file'): string {
  return settleBlocks(text, {
    word: 'engine',
    names: ENGINE_NAMES,
    keep: (names) => names.includes(engine),
    line: (line, names) =>
      HASH.test(file) && !names.includes('postgresql') ? line.replace(/^(\s*)# ?/, '$1') : line,
    file,
  });
}

/**
 * The starter (written for PostgreSQL) put on the project's database: its schema and migrations
 * in `apps/api/prisma`, its blocks in `texts`, the addresses its containers have.
 */
export function settleDatabase(target: string, engine: Engine, texts: readonly string[]) {
  const { variant, docker } = ENGINES[engine];
  const prisma = join(target, 'apps/api/prisma');
  if (variant)
    for (const part of ['schema.prisma', 'migrations']) {
      const own = join(prisma, variant, part);
      if (!existsSync(own)) throw new CreateAppError(`The starter has no ${relative(target, own)}`);
      rmSync(join(prisma, part), { recursive: true, force: true });
      renameSync(own, join(prisma, part));
    }
  for (const other of new Set(ENGINE_NAMES.flatMap((e) => ENGINES[e].variant ?? [])))
    rmSync(join(prisma, other), { recursive: true, force: true });

  for (const file of texts) {
    if (!existsSync(file)) continue;
    const text = readFileSync(file, 'utf8');
    const settled = (
      text.includes('rawasi:engine') ? settleEngine(text, engine, relative(target, file)) : text
    ).replaceAll(ENGINES.postgresql.docker, docker);
    if (settled !== text) writeFileSync(file, settled);
  }
}
