import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Engine } from './engines';
import { FEATURE_NAMES, FEATURES, type FeatureName } from './features';
import {
  createApp,
  CreateAppError,
  missingNeeds,
  type AppName,
  type Database,
  type Ports,
} from './index';

/**
 * How a project was made, kept in its root package.json (`"rawasi"`): what `addFeatures` makes it
 * again from, to know what the starter gave it and what the project changed since.
 */
export interface Manifest {
  /** The create-rawasi (and @rawasi) version it was made with. */
  version: string;
  apps: AppName[];
  features: FeatureName[];
  /** The database it is on; none said: PostgreSQL, from before there was another. */
  engine?: Engine;
  database: Database;
  /** The name people see, when it is not the starter's. */
  title?: string;
  /** The ports other than the starter's it was given. */
  ports?: Ports;
}

/** The project's manifest; a project made before manifests has none. */
export function readManifest(root: string): Manifest {
  const file = join(root, 'package.json');
  if (!existsSync(file)) throw new CreateAppError(`${root} has no package.json`);
  const pkg = JSON.parse(readFileSync(file, 'utf8')) as { rawasi?: Manifest };
  if (!pkg.rawasi)
    throw new CreateAppError(
      `${file} names no "rawasi": the project was made by an older create-rawasi, before features could be added`,
    );
  return pkg.rawasi;
}

/** `features` with every feature they need (and those need), in the starter's order. */
export function withNeeds(features: readonly FeatureName[]): FeatureName[] {
  let all = [...features];
  for (let missing = missingNeeds(all); missing.length > 0; missing = missingNeeds(all))
    all = [...all, ...missing.map((m) => m.needs)];
  return FEATURE_NAMES.filter((f) => all.includes(f));
}

export interface AddOptions {
  /** The project's folder: the one whose package.json says how it was made (`"rawasi"`). */
  root: string;
  /** The features to add; the ones they need come with them. */
  features: readonly FeatureName[];
  /** The starter to make the project's two versions from (default: this package's). */
  templateDir?: string;
  /**
   * Lays a folder out the way the project's code is (the CLI ran its Prettier after installing):
   * by default, the project's own Prettier.
   */
  format?: (dir: string) => void;
  /** For the new migrations' folder names. */
  now?: Date;
  /** For the new secrets (tests). */
  random?: (bytes: number) => Buffer;
}

export interface Added {
  /** Every feature the project now has. */
  features: FeatureName[];
  /** The ones added: those asked for, and what they need. */
  added: FeatureName[];
  /** Files written as the starter has them (new ones, or ones the project never changed). */
  written: string[];
  /** Files the project had changed, merged with the feature's lines. */
  merged: string[];
  /** Files merged with conflicts: both changed the same lines, marked `<<<<<<<` for you. */
  conflicts: string[];
  /** Files the feature changes that the project removed or keeps as binary: left as they are. */
  kept: string[];
  /** The feature's migrations, renamed to run after the project's own. */
  migrations: string[];
  /** Settings added to apps/api/.env (new ones, with fresh secrets). */
  env: string[];
  /** The first administrator, when accounts came with these features. */
  admin?: { email: string; password: string };
}

/** Where a migration's folder sits and its name: `apps/api/prisma/migrations/<stamp>_<name>`. */
const MIGRATIONS = 'apps/api/prisma/migrations';
const MIGRATION = /^(\d{14})_(.+)$/;
/** Made from the API's code, not merged as text: its routes and schemas are joined instead. */
const DOCUMENT = 'apps/api/openapi.json';
/** Made from the document: written again from the joined one. */
const TYPES = 'packages/api-types/src/schema.d.ts';
const SECRETS = ['JWT_SECRET', 'ENCRYPTION_KEYS', 'ADMIN_PASSWORD'] as const;

/**
 * Adds features to a project made without them: the starter is made twice the way the project was
 * (as it was made, and with the features), and what the features change between the two is merged
 * into the project's files, keeping the project's own changes (`git merge-file`). New migrations
 * are renamed to run after the project's own, the API's document gets the features' routes, the
 * API's .env the settings it lacks (with fresh secrets), and the manifest the features. Install
 * the packages afterwards (`pnpm install`), then `pnpm db:setup` and `pnpm verify`.
 */
export function addFeatures(o: AddOptions): Added {
  const manifest = readManifest(o.root);
  const asked = o.features.filter((f) => !manifest.features.includes(f));
  if (asked.length === 0) throw new CreateAppError('The project has these features already');
  const features = withNeeds([...manifest.features, ...asked]);
  const added = features.filter((f) => !manifest.features.includes(f));
  const name = (JSON.parse(readFileSync(join(o.root, 'package.json'), 'utf8')) as { name: string })
    .name;

  const work = mkdtempSync(join(tmpdir(), 'rawasi-add-'));
  try {
    const make = (dir: string, kept: readonly FeatureName[]) => {
      const target = createApp({
        targetDir: join(work, dir),
        name,
        title: manifest.title,
        templateDir: o.templateDir,
        version: manifest.version,
        apps: manifest.apps,
        engine: manifest.engine,
        database: manifest.database,
        ports: manifest.ports,
        features: kept,
      });
      (o.format ?? projectPrettier(o.root))(target);
      return target;
    };
    const before = make('before', manifest.features);
    const after = make('after', features);
    const result: Added = {
      features,
      added,
      written: [],
      merged: [],
      conflicts: [],
      kept: [],
      migrations: [],
      env: [],
    };

    const paths = new Set([...walk(before), ...walk(after)]);
    for (const path of [...paths].sort()) {
      if (path.startsWith(`${MIGRATIONS}/`) && MIGRATION.test(path.split('/')[4] ?? '')) continue;
      if (path === TYPES) continue;
      const was = read(join(before, path));
      const will = read(join(after, path));
      if (was?.equals(will ?? Buffer.alloc(0)) && will) continue;
      const file = join(o.root, path);
      const mine = read(file);
      if ((path === DOCUMENT || path.endsWith('package.json')) && was && will && mine) {
        (path === DOCUMENT ? joinDocuments : joinManifests)(file, was, mine, will);
        result[mine.equals(was) ? 'written' : 'merged'].push(path);
        continue;
      }
      merge(file, path, was, mine, will, result);
    }

    // The types: the starter's when the document is, else made from the joined document.
    const typesAfter = read(join(after, TYPES));
    const typesBefore = read(join(before, TYPES));
    if (typesAfter && typesBefore && !typesAfter.equals(typesBefore)) {
      const document = read(join(o.root, DOCUMENT));
      if (document?.equals(read(join(after, DOCUMENT)) ?? Buffer.alloc(0))) {
        writeFileSync(join(o.root, TYPES), typesAfter);
        result.written.push(TYPES);
      } else if (generateTypes(o.root)) result.merged.push(TYPES);
      else result.kept.push(TYPES);
    }

    result.migrations = addMigrations(o.root, before, after, o.now ?? new Date());
    Object.assign(result, completeEnv(o.root, o.random ?? randomBytes));
    return result;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** Every file under `dir`, relative, with `/` (no node_modules, no .git). */
function walk(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(dir, prefix))) {
    if (entry === 'node_modules' || entry === '.git') continue;
    const rel = prefix ? `${prefix}/${entry}` : entry;
    if (statSync(join(dir, rel)).isDirectory()) out.push(...walk(dir, rel));
    else out.push(rel);
  }
  return out;
}

const read = (file: string) => (existsSync(file) ? readFileSync(file) : undefined);
/** Text has no NUL byte in its first 8 kB. */
const isText = (b: Buffer) => !b.subarray(0, 8000).includes(0);

/** One file: the starter's change (`was` → `will`) applied to the project's (`mine`). */
function merge(
  file: string,
  path: string,
  was: Buffer | undefined,
  mine: Buffer | undefined,
  will: Buffer | undefined,
  result: Added,
) {
  const write = (content: Buffer) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  if (!will) {
    // The features take a file away (none does today): it goes unless the project changed it.
    if (mine && was?.equals(mine)) rmSync(file);
    else if (mine) result.kept.push(path);
    return;
  }
  if (!mine) {
    if (was) result.kept.push(path);
    else {
      write(will);
      result.written.push(path);
    }
    return;
  }
  if (mine.equals(will)) return;
  if (was?.equals(mine)) {
    write(will);
    result.written.push(path);
    return;
  }
  if (!isText(mine) || !isText(will) || (was && !isText(was))) {
    result.kept.push(path);
    return;
  }
  const { text, conflicts } = mergeText(mine, was ?? Buffer.alloc(0), will);
  write(text);
  result[conflicts ? 'conflicts' : 'merged'].push(path);
}

/**
 * A three-way merge of text (`git merge-file`): the merged text and its conflicts' count. Where
 * both only added lines at one place (a module of the project's and the feature's, above the
 * generator's marker), both stay, the feature's first: as if it had come before the project's.
 * Lines both changed are left marked for a person.
 */
export function mergeText(
  mine: Buffer,
  was: Buffer,
  will: Buffer,
): { text: Buffer; conflicts: number } {
  const dir = mkdtempSync(join(tmpdir(), 'rawasi-merge-'));
  try {
    const at = (n: string, b: Buffer) => {
      writeFileSync(join(dir, n), b);
      return join(dir, n);
    };
    const r = spawnSync(
      'git',
      [
        'merge-file',
        '-p',
        '--diff3',
        '-L',
        'yours',
        '-L',
        'before',
        '-L',
        'the feature',
        at('mine', mine),
        at('was', was),
        at('will', will),
      ],
      { encoding: 'buffer' },
    );
    if (r.error || r.status === null || r.status < 0 || r.status > 127)
      throw new CreateAppError(
        `git merge-file failed: ${r.error?.message ?? r.stderr.toString()} (git must be installed)`,
      );
    return r.status === 0 ? { text: r.stdout, conflicts: 0 } : settleAdditions(r.stdout.toString());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** `git merge-file --diff3` output with every conflict where nothing was there before settled. */
function settleAdditions(text: string): { text: Buffer; conflicts: number } {
  const out: string[] = [];
  let conflicts = 0;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== '<<<<<<< yours') {
      out.push(lines[i]!);
      continue;
    }
    const part = (end: string) => {
      const taken: string[] = [];
      while (++i < lines.length && lines[i] !== end) taken.push(lines[i]!);
      return taken;
    };
    const ours = part('||||||| before');
    const base = part('=======');
    const theirs = part('>>>>>>> the feature');
    if (base.length === 0) out.push(...theirs, ...ours);
    else {
      conflicts++;
      out.push(
        '<<<<<<< yours',
        ...ours,
        '||||||| before',
        ...base,
        '=======',
        ...theirs,
        '>>>>>>> the feature',
      );
    }
  }
  return { text: Buffer.from(out.join('\n')), conflicts };
}

/**
 * A manifest: the project's, with the dependencies and scripts the features add, change or take
 * away (dependencies in name order, as pnpm keeps them), and the features' manifest (`rawasi`).
 */
function joinManifests(file: string, was: Buffer, mine: Buffer, will: Buffer) {
  if (mine.equals(was)) {
    writeFileSync(file, will);
    return;
  }
  type Pkg = Record<string, unknown>;
  const [before, ours, after] = [was, mine, will].map((b) => JSON.parse(b.toString()) as Pkg) as [
    Pkg,
    Pkg,
    Pkg,
  ];
  const result: Pkg = { ...ours };
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue;
    const a = before[key];
    const b = after[key];
    const isRecord = (v: unknown): v is Record<string, unknown> =>
      typeof v === 'object' && v !== null && !Array.isArray(v);
    const mineToo = ours[key];
    if (key !== 'rawasi' && isRecord(a) && isRecord(b) && isRecord(mineToo)) {
      const out: Record<string, unknown> = { ...mineToo };
      for (const k of Object.keys(a)) if (!(k in b)) delete out[k];
      for (const [k, v] of Object.entries(b))
        if (!(k in a) || JSON.stringify(a[k]) !== JSON.stringify(v)) out[k] = v;
      result[key] = /ependencies$/.test(key)
        ? Object.fromEntries(Object.entries(out).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
        : out;
    } else if (b === undefined) delete result[key];
    else result[key] = b;
  }
  writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
}

type Document = {
  paths?: Record<string, unknown>;
  components?: Record<string, Record<string, unknown> | undefined>;
} & Record<string, unknown>;

/**
 * The API's document: the project's, with the paths, schemas and security schemes the features
 * add (and without those they take away). Its order is the project's, the features' after it:
 * `pnpm api:types` writes it again in the API's own.
 */
export function joinDocuments(file: string, was: Buffer, mine: Buffer, will: Buffer) {
  if (mine.equals(was)) {
    writeFileSync(file, will);
    return;
  }
  const [before, ours, after] = [was, mine, will].map(
    (b) => JSON.parse(b.toString()) as Document,
  ) as [Document, Document, Document];
  /** `ours`, with what `a` → `b` added, changed and took away. */
  const keys = (
    a: Record<string, unknown> = {},
    b: Record<string, unknown> = {},
    mineToo: Record<string, unknown> = {},
  ) => {
    const out: Record<string, unknown> = { ...mineToo };
    for (const k of Object.keys(a)) if (!(k in b)) delete out[k];
    for (const [k, v] of Object.entries(b))
      if (!(k in a) || JSON.stringify(a[k]) !== JSON.stringify(v)) out[k] = v;
    return out;
  };
  const components: Record<string, Record<string, unknown> | undefined> = {
    ...(ours.components ?? {}),
  };
  for (const part of new Set([
    ...Object.keys(before.components ?? {}),
    ...Object.keys(after.components ?? {}),
  ]))
    components[part] = keys(
      before.components?.[part],
      after.components?.[part],
      ours.components?.[part],
    );
  const result: Document = {
    ...ours,
    paths: keys(before.paths, after.paths, ours.paths),
    components,
  };
  writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
}

/** packages/api-types from the API's document, with the project's openapi-typescript. */
function generateTypes(root: string): boolean {
  const bin = join(root, 'packages/api-types/node_modules/.bin/openapi-typescript');
  if (!existsSync(bin)) return false;
  const r = spawnSync(
    bin,
    ['../../apps/api/openapi.json', '-o', 'src/schema.d.ts', '--default-non-nullable=false'],
    { cwd: join(root, 'packages/api-types'), stdio: 'pipe' },
  );
  return r.status === 0;
}

const stamp = (d: Date) => d.toISOString().replace(/\D/g, '').slice(0, 14);
const nextSecond = (s: string) =>
  stamp(
    new Date(
      new Date(
        s.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3T$4:$5:$6Z'),
      ).getTime() + 1000,
    ),
  );

/**
 * The features' migrations (in the starter with them, not without), in their order, renamed to
 * run after every migration the project has: their names keep, their times are now's. One the
 * project has already (by name) is not added twice.
 */
function addMigrations(root: string, before: string, after: string, now: Date): string[] {
  const names = (dir: string) =>
    existsSync(join(dir, MIGRATIONS))
      ? readdirSync(join(dir, MIGRATIONS)).filter((d) => MIGRATION.test(d))
      : [];
  const had = new Set(names(before));
  const mine = names(root);
  const have = new Set(mine.map((d) => MIGRATION.exec(d)![2]));
  let last =
    mine
      .map((d) => MIGRATION.exec(d)![1])
      .sort()
      .at(-1) ?? '';
  const out: string[] = [];
  for (const folder of names(after).sort()) {
    if (had.has(folder)) continue;
    const name = MIGRATION.exec(folder)![2]!;
    if (have.has(name)) continue;
    const time = stamp(now) > last ? stamp(now) : nextSecond(last);
    last = time;
    const to = `${MIGRATIONS}/${time}_${name}`;
    cpSync(join(after, MIGRATIONS, folder), join(root, to), { recursive: true });
    out.push(to);
  }
  return out;
}

/**
 * The settings apps/api/.env lacks, from its (merged) .env.example: fresh secrets where they are
 * secrets (and the first administrator's password), the example's values for the rest. A project
 * with no .env yet gets one from `pnpm db:setup`.
 */
function completeEnv(
  root: string,
  random: (bytes: number) => Buffer,
): Pick<Added, 'env' | 'admin'> {
  const file = join(root, 'apps/api/.env');
  const example = join(root, 'apps/api/.env.example');
  if (!existsSync(file) || !existsSync(example)) return { env: [] };
  const text = readFileSync(file, 'utf8');
  const keyOf = (line: string) => /^([A-Z0-9_]+)=/.exec(line)?.[1];
  const have = new Set(text.split('\n').map(keyOf).filter(Boolean));
  const fresh: Record<(typeof SECRETS)[number], string> = {
    JWT_SECRET: random(48).toString('base64url'),
    ENCRYPTION_KEYS: `k1:${random(32).toString('base64')}`,
    ADMIN_PASSWORD: random(18).toString('base64url'),
  };
  const lines: string[] = [];
  const env: string[] = [];
  let email = '';
  for (const line of readFileSync(example, 'utf8').split('\n')) {
    const key = keyOf(line);
    if (key === 'ADMIN_EMAIL') email = line.slice(key.length + 1);
    if (!key || have.has(key)) continue;
    const value = (SECRETS as readonly string[]).includes(key)
      ? fresh[key as (typeof SECRETS)[number]]
      : line.slice(key.length + 1);
    lines.push(`${key}=${value}`);
    env.push(key);
  }
  if (lines.length === 0) return { env };
  writeFileSync(
    file,
    `${text.replace(/\n*$/, '\n')}\n# Added with the new features (rawasi add)\n${lines.join('\n')}\n`,
  );
  if (!env.includes('ADMIN_PASSWORD')) return { env };
  return {
    env,
    admin: { email: envValue(text, 'ADMIN_EMAIL') ?? email, password: fresh.ADMIN_PASSWORD },
  };
}

const envValue = (text: string, key: string) =>
  text
    .split('\n')
    .find((l) => l.startsWith(`${key}=`))
    ?.slice(key.length + 1);

/** Lays a folder out with the project's own Prettier (installed with its packages). */
export function projectPrettier(root: string): (dir: string) => void {
  const bin = join(root, 'node_modules/.bin/prettier');
  if (!existsSync(bin))
    throw new CreateAppError(
      `${root}: run pnpm install first (the project's Prettier lays out the new code)`,
    );
  return (dir) => {
    execFileSync(bin, ['--write', '.', '--log-level', 'warn'], { cwd: dir, stdio: 'pipe' });
  };
}

/** The features named on the command line, refused when one is not a feature. */
export function parseAddFeatures(names: readonly string[]): FeatureName[] {
  const out = names.map((n) => n.trim().toLowerCase()).filter(Boolean);
  if (out.length === 0)
    throw new CreateAppError(`Name a feature to add: ${FEATURE_NAMES.join(', ')}`);
  for (const n of out)
    if (!(n in FEATURES))
      throw new CreateAppError(`"${n}" is not a feature: ${FEATURE_NAMES.join(', ')}`);
  return FEATURE_NAMES.filter((f) => out.includes(f));
}
