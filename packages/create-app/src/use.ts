import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MakeError, mysqlMigration, mysqlSchema, schemaEngine } from '@rawasi/make';
import { type Database, databaseOf, type Engine, ENGINES, isDatabaseUrl } from './engines';
import { CreateAppError, type Ports } from './index';
import {
  type Manifest,
  type Merged,
  mergeText,
  mergeTrees,
  MIGRATION,
  MIGRATIONS,
  read,
  readManifest,
  remake,
  type RemakeOptions,
  stamp,
  walk,
} from './merge';

const API = 'apps/api';
const SCHEMA = `${API}/prisma/schema.prisma`;
/** The project's own PostgreSQL keeps its data here; two files keep it out of git and Docker. */
const DATA = '.data';
const DATA_KEPT_OUT = ['.gitignore', '.dockerignore'];

export interface UseOptions extends RemakeOptions {
  /** The database to move to. */
  engine: Engine;
  /** Where it runs in development (default: where the project's does, if it can). */
  database?: Database;
  /** The address of a server of the project's own (`local`). */
  databaseUrl?: string;
  /** Ports for its containers, when something on this computer holds the usual ones. */
  ports?: Ports;
  /** What `mysqlTables` gave, when it was asked first. */
  tables?: Tables | null;
  /** For the new migration's folder name. */
  now?: Date;
}

export interface Used extends Merged {
  from: Engine;
  /** Where the new database runs in development. */
  database: Database;
  /** The one migration that makes every table there; none when the tables stay as they are. */
  migration?: string;
  /** apps/api/.env names the new address, the old one in a comment above it. */
  env: boolean;
  /**
   * What a person moves, as `file:line` and its text: what the project's own migrations did
   * besides its tables, and the SQL its code writes for PostgreSQL.
   */
  byHand: string[];
}

/** Where the new database will run; refuses a move that cannot be made. */
export function checkUse(
  manifest: Manifest,
  { engine, database, databaseUrl }: Pick<UseOptions, 'engine' | 'database' | 'databaseUrl'>,
): Database {
  const { label, variant, databases } = ENGINES[engine];
  if (!manifest.engine)
    throw new CreateAppError(
      `The project was made by create-rawasi ${manifest.version}, from before there was a choice of database: its code is written for PostgreSQL alone`,
    );
  if (manifest.engine === engine) throw new CreateAppError(`The project is on ${label} already`);
  if (!variant)
    throw new CreateAppError(
      `A project does not move to ${label}: a schema written for ${ENGINES[manifest.engine].label} does not say all that ${label}'s does. One that came from ${label} has it in git`,
    );
  if (databaseUrl && !isDatabaseUrl(databaseUrl, engine))
    throw new CreateAppError(`"${databaseUrl}" is not an address of ${label}`);
  const same = databases.includes(manifest.database) ? manifest.database : undefined;
  return databaseOf(engine, database ?? same);
}

/**
 * Moves a project to another database: PostgreSQL to MySQL or MariaDB, or one of these to the
 * other. The starter is made twice the way the project was, on the old one and on the new, and the
 * difference (Docker, CI, production, scripts, texts) is merged into the project's files, its own
 * changes kept. Its schema is converted, its own models with the starter's, and its migrations
 * become one that makes every table as the schema says: commit the old ones first. No data is
 * moved. Install the packages afterwards (`pnpm install`), then `pnpm db:setup` and `pnpm verify`.
 */
export function useEngine(o: UseOptions): Used {
  const manifest = readManifest(o.root);
  const database = checkUse(manifest, o);
  const from = manifest.engine!;

  const work = mkdtempSync(join(tmpdir(), 'rawasi-use-'));
  try {
    // What may refuse comes first: until then nothing of the project is written.
    const tables = o.tables === undefined ? mysqlTables(o.root) : o.tables;
    const before = remake(o, join(work, 'before'));
    const after = remake(o, join(work, 'after'), {
      engine: o.engine,
      database,
      ports: o.ports ?? carried(manifest.ports),
    });

    const result: Used = {
      from,
      database,
      written: [],
      merged: [],
      conflicts: [],
      kept: [],
      env: false,
      byHand: tables ? [...migrationsByHand(o.root, before), ...codeByHand(o.root, before)] : [],
    };
    // The data stays when its database goes: what keeps it out of git stays with it.
    const data = existsSync(join(o.root, DATA));
    mergeTrees(
      {
        root: o.root,
        before,
        after,
        skip: (path) =>
          path === SCHEMA ||
          path.startsWith(`${MIGRATIONS}/`) ||
          (data && DATA_KEPT_OUT.includes(path)),
        label: ENGINES[o.engine].label,
      },
      result,
    );

    if (tables) {
      writeFileSync(join(o.root, SCHEMA), tables.schema);
      result.migration = replaceMigrations(o.root, after, tables.sql, o.now ?? new Date());
    }
    result.env = moveEnv(o, { from, before, after, database });
    return result;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** The ports a move keeps: Mailpit's, and MySQL's between it and MariaDB. */
const carried = (ports: Ports = {}): Ports =>
  Object.fromEntries(
    Object.entries(ports).filter(([key]) => ['mysql', 'smtp', 'mailpit'].includes(key)),
  );

/** The project's tables, for another database. */
export interface Tables {
  /** Its schema.prisma. */
  schema: string;
  /** The SQL that makes all of them. */
  sql: string;
}

/**
 * The project's tables as MySQL and MariaDB have them; null when its schema is theirs already.
 * Writes nothing in the project, and refuses, naming each, the fields that use what only
 * PostgreSQL has.
 */
export function mysqlTables(root: string): Tables | null {
  const schema = readFileSync(join(root, SCHEMA), 'utf8');
  if (schemaEngine(schema) === 'mysql') return null;
  const bin = join(root, API, 'node_modules/.bin/prisma');
  if (!existsSync(bin))
    throw new CreateAppError(`${root}: run pnpm install first (its Prisma writes the migration)`);
  const prisma = (...args: string[]) =>
    execFileSync(bin, args, {
      cwd: join(root, API),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      // Nothing is connected to: Prisma only wants an address of the right kind.
      env: { ...process.env, DATABASE_URL: 'mysql://none@127.0.0.1:1/none' },
    });
  const work = mkdtempSync(join(tmpdir(), 'rawasi-tables-'));
  try {
    const file = join(work, 'schema.prisma');
    writeFileSync(file, mysqlSchema(schema));
    prisma('format', '--schema', file);
    const sql = prisma(
      ...['migrate', 'diff', '--script', '--from-empty'],
      ...['--to-schema-datamodel', file],
    );
    return { schema: readFileSync(file, 'utf8'), sql: mysqlMigration(sql, schema) };
  } catch (e) {
    if (e instanceof MakeError) throw new CreateAppError(e.message);
    const { stderr } = e as { stderr?: string };
    throw stderr ? new CreateAppError(`Prisma could not read the schema:\n${stderr}`) : e;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const migrationsOf = (dir: string) =>
  existsSync(join(dir, MIGRATIONS))
    ? readdirSync(join(dir, MIGRATIONS)).filter((d) => MIGRATION.test(d))
    : [];

/** Every migration gone, and one in their place: its path (none for a schema with no table). */
function replaceMigrations(root: string, after: string, sql: string, now: Date) {
  const to = join(root, MIGRATIONS);
  for (const old of migrationsOf(root)) rmSync(join(to, old), { recursive: true });
  mkdirSync(to, { recursive: true });
  cpSync(join(after, MIGRATIONS, 'migration_lock.toml'), join(to, 'migration_lock.toml'));
  if (!/^\s*CREATE TABLE/m.test(sql)) return undefined;
  const path = `${MIGRATIONS}/${stamp(now)}_init`;
  mkdirSync(join(root, path));
  writeFileSync(join(root, path, 'migration.sql'), `${sql.trim()}\n`);
  return path;
}

/** What a migration does that its schema does not say: rows, functions, triggers, checks… */
const BESIDES_TABLES =
  /^(?:INSERT\s+INTO|COPY|DO|CREATE\s+(?:OR\s+REPLACE\s+)?(?:FUNCTION|PROCEDURE|AGGREGATE|(?:CONSTRAINT\s+)?TRIGGER|(?:MATERIALIZED\s+)?VIEW|RULE|POLICY|SEQUENCE|EXTENSION|DOMAIN)|CREATE\s+(?:UNIQUE\s+)?INDEX\b.*\b(?:WHERE|USING\s+(?!btree)))\b|\bCHECK\s*\(|\bEXCLUDE\s+USING\b/is;
/** The functions the search columns are kept by, written again by a module or a newer version of
 * @rawasi/arabic: MySQL's columns do without them. */
const SEARCH_KEYS = /^CREATE\s+OR\s+REPLACE\s+FUNCTION\s+rawasi_(?:search|sound)_key\b/i;
/** SQL in the code (PostgreSQL's, unless it is the starter's), and what only its client takes. */
const POSTGRESQL_CODE =
  /\$(?:query|execute)Raw(?:Unsafe)?\b|\bPrisma\.(?:sql|raw)\b|\bmode:\s*'insensitive'|\bQueryMode\b/;
const COMMENT = /^\s*(?:--|\/\/|\/?\*)/;
const at = (file: string, line: number, text: string) =>
  `${file}:${line}: ${text.trim().slice(0, 90)}`;

/** What the project's own migrations (by name: `rawasi add` gives the starter's a new time) did. */
function migrationsByHand(root: string, before: string): string[] {
  const name = (folder: string) => MIGRATION.exec(folder)![2]!;
  const starters = new Set(migrationsOf(before).map(name));
  return migrationsOf(root)
    .sort()
    .filter((folder) => !starters.has(name(folder)))
    .flatMap((folder) => {
      const file = `${MIGRATIONS}/${folder}/migration.sql`;
      let line = 1;
      return (read(join(root, file))?.toString() ?? '').split(/(?<=;)[ \t]*\n/).flatMap((text) => {
        const lines = text.split('\n');
        const start = line;
        line += lines.length;
        const first = lines.findIndex((l) => l.trim() && !COMMENT.test(l));
        const statement = lines
          .filter((l) => !COMMENT.test(l))
          .join('\n')
          .trim();
        return BESIDES_TABLES.test(statement) && !SEARCH_KEYS.test(statement)
          ? [at(file, start + first, lines[first]!)]
          : [];
      });
    });
}

/** The lines the project wrote in the API that speak PostgreSQL. */
function codeByHand(root: string, before: string): string[] {
  return ['src', 'test', 'prisma']
    .map((part) => `${API}/${part}`)
    .filter((dir) => existsSync(join(root, dir)))
    .flatMap((dir) => walk(join(root, dir)).map((path) => `${dir}/${path}`))
    .filter((path) => path.endsWith('.ts') && !path.startsWith(`${API}/src/generated/`))
    .flatMap((path) => {
      const starters = new Set(read(join(before, path))?.toString().split('\n'));
      return readFileSync(join(root, path), 'utf8')
        .split('\n')
        .flatMap((line, i) =>
          POSTGRESQL_CODE.test(line) && !COMMENT.test(line) && !starters.has(line)
            ? [at(path, i + 1, line)]
            : [],
        );
    });
}

const ADDRESS = /^DATABASE_URL=(.*)$/m;

/**
 * apps/api/.env on the new database: its comments and the settings still as the example had them
 * follow the new example, and the address is the new one, the old one in a comment above it. False
 * when there is no .env (`pnpm db:setup` writes it) or nothing in it changes.
 */
function moveEnv(
  o: UseOptions,
  {
    from,
    before,
    after,
    database,
  }: Record<'before' | 'after', string> & {
    from: Engine;
    database: Database;
  },
): boolean {
  const file = join(o.root, API, '.env');
  const mine = read(file)?.toString();
  if (mine === undefined) return false;
  const example = (dir: string) => readFileSync(join(dir, API, '.env.example'), 'utf8');
  const [was, will] = [example(before), example(after)];
  const old = ADDRESS.exec(mine)?.[1] ?? '';
  // A server of the project's own that takes the new database's addresses is the one it is on.
  const same = database === 'local' && isDatabaseUrl(old.replace(/^"|"$/g, ''), o.engine);
  const address = o.databaseUrl ?? (same ? old : (ADDRESS.exec(will)?.[1] ?? ''));

  const set = (text: string, line: string) => text.replace(ADDRESS, () => line);
  const merged = mergeText(
    Buffer.from(set(mine, ADDRESS.exec(was)?.[0] ?? '')),
    Buffer.from(was),
    Buffer.from(will),
  );
  const moved = set(
    // Lines both changed: no conflict marks in a .env, only its address moves.
    merged.conflicts ? mine : merged.text.toString(),
    old && old !== address
      ? `# ${ENGINES[from].label}'s, where the data still is: ${old}\nDATABASE_URL=${address}`
      : `DATABASE_URL=${address}`,
  );
  if (moved === mine) return false;
  writeFileSync(file, moved);
  return true;
}
