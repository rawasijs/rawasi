import { execFileSync, spawnSync } from 'node:child_process';
import {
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
import type { FeatureName } from './features';
import {
  createApp,
  CreateAppError,
  type AppName,
  type CreateAppOptions,
  type Database,
  type Ports,
} from './index';

// A project changed after it was made (a feature added, another database): the starter is made
// again twice the way the project was, without the change and with it, and what differs between the
// two is merged into the project's files, its own changes kept.

/**
 * How a project was made, kept in its root package.json (`"rawasi"`): what `remake` makes it again
 * from, to know what the starter gave it and what the project changed since.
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
  /** The AI coding tools its rules are written for (`rawasi ai:install`). */
  ai?: string[];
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

/** Where a migration's folder sits and its name: `apps/api/prisma/migrations/<stamp>_<name>`. */
export const MIGRATIONS = 'apps/api/prisma/migrations';
export const MIGRATION = /^(\d{14})_(.+)$/;
/** The time in a migration's folder name. */
export const stamp = (d: Date) => d.toISOString().replace(/\D/g, '').slice(0, 14);
/** Made from the API's code, not merged as text: its routes and schemas are joined instead. */
export const DOCUMENT = 'apps/api/openapi.json';

export interface RemakeOptions {
  /** The project's folder: the one whose package.json says how it was made (`"rawasi"`). */
  root: string;
  /** The starter to make the project's two versions from (default: this package's). */
  templateDir?: string;
  /**
   * Lays a folder out the way the project's code is (the CLI ran its Prettier after installing):
   * by default, the project's own Prettier.
   */
  format?: (dir: string) => void;
}

/** The starter made again in `targetDir` the way the project was, but for `change`. */
export function remake(
  o: RemakeOptions,
  targetDir: string,
  change: Pick<CreateAppOptions, 'features' | 'engine' | 'database' | 'ports'> = {},
): string {
  const { version, apps, features, engine, database, title, ports } = readManifest(o.root);
  const { name } = JSON.parse(readFileSync(join(o.root, 'package.json'), 'utf8')) as {
    name: string;
  };
  const target = createApp({
    targetDir,
    name,
    title,
    templateDir: o.templateDir,
    version,
    apps,
    features,
    engine,
    database,
    ports,
    ...change,
  });
  (o.format ?? projectPrettier(o.root))(target);
  return target;
}

/** What became of the project's files. */
export interface Merged {
  /** Files written as the starter has them (new ones, or ones the project never changed). */
  written: string[];
  /** Files the project had changed, merged with the change's lines. */
  merged: string[];
  /** Files merged with conflicts: both changed the same lines, marked `<<<<<<<` for you. */
  conflicts: string[];
  /**
   * What the starter changes and the project removed, never had (it was made before), wrote its own
   * way or keeps as binary: left as it is. A script of a package.json is named with it:
   * `package.json: scripts.dev`.
   */
  kept: string[];
}

/** What the starter changes from `before` to `after`, in the project's files. */
export function mergeTrees(
  o: {
    root: string;
    before: string;
    after: string;
    /** Files something else settles. */
    skip?: (path: string) => boolean;
    /** What the starter's side of a conflict is called. */
    label: string;
  },
  result: Merged,
) {
  for (const path of [...new Set([...walk(o.before), ...walk(o.after)])].sort()) {
    if (o.skip?.(path)) continue;
    const was = read(join(o.before, path));
    const will = read(join(o.after, path));
    if (was && will && was.equals(will)) continue;
    const file = join(o.root, path);
    const mine = read(file);
    if (was && will && mine && (path === DOCUMENT || path.endsWith('package.json'))) {
      if (path === DOCUMENT) joinDocuments(file, was, mine, will);
      else
        result.kept.push(...joinManifests(file, was, mine, will).map((name) => `${path}: ${name}`));
      result[mine.equals(was) ? 'written' : 'merged'].push(path);
      continue;
    }
    mergeFile(file, path, was, mine, will, result, o.label);
  }
}

/** Every file under `dir`, relative, with `/` (no node_modules, no .git). */
export function walk(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(dir, prefix))) {
    if (entry === 'node_modules' || entry === '.git') continue;
    const rel = prefix ? `${prefix}/${entry}` : entry;
    if (statSync(join(dir, rel)).isDirectory()) out.push(...walk(dir, rel));
    else out.push(rel);
  }
  return out;
}

/** A file's bytes; undefined when it is not there. */
export const read = (file: string) => (existsSync(file) ? readFileSync(file) : undefined);
/** Text has no NUL byte in its first 8 kB. */
const isText = (b: Buffer) => !b.subarray(0, 8000).includes(0);

/** One file: the starter's change (`was` → `will`) applied to the project's (`mine`). */
function mergeFile(
  file: string,
  path: string,
  was: Buffer | undefined,
  mine: Buffer | undefined,
  will: Buffer | undefined,
  result: Merged,
  label: string,
) {
  const write = (content: Buffer) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  if (!will) {
    // The change takes a file away: it goes unless the project changed it.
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
  const { text, conflicts } = mergeText(mine, was ?? Buffer.alloc(0), will, label);
  write(text);
  result[conflicts ? 'conflicts' : 'merged'].push(path);
}

/**
 * A three-way merge of text (`git merge-file`): the merged text and its conflicts' count. Where
 * both only added lines at one place (a module of the project's and the feature's, above the
 * generator's marker), both stay, the feature's first: as if it had come before the project's.
 * Lines both changed are left marked for a person, the starter's side named `label`.
 */
export function mergeText(
  mine: Buffer,
  was: Buffer,
  will: Buffer,
  label = 'the feature',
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
        label,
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
    return r.status === 0
      ? { text: r.stdout, conflicts: 0 }
      : settleAdditions(r.stdout.toString(), label);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** `git merge-file --diff3` output with every conflict where nothing was there before settled. */
function settleAdditions(text: string, label: string): { text: Buffer; conflicts: number } {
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
    const theirs = part(`>>>>>>> ${label}`);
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
        `>>>>>>> ${label}`,
      );
    }
  }
  return { text: Buffer.from(out.join('\n')), conflicts };
}

/**
 * A manifest: the project's, with the dependencies and scripts the change adds, changes or takes
 * away (dependencies in name order, as pnpm keeps them), and how the project is made now
 * (`rawasi`). A script the project wrote its own way stays so: their names are returned.
 */
function joinManifests(file: string, was: Buffer, mine: Buffer, will: Buffer): string[] {
  if (mine.equals(was)) {
    writeFileSync(file, will);
    return [];
  }
  type Pkg = Record<string, unknown>;
  const [before, ours, after] = [was, mine, will].map((b) => JSON.parse(b.toString()) as Pkg) as [
    Pkg,
    Pkg,
    Pkg,
  ];
  const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  const kept: string[] = [];
  const result: Pkg = { ...ours };
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const [a, b, mineToo] = [before[key], after[key], ours[key]];
    if (same(a, b)) continue;
    if (isRecord(a) && isRecord(b) && isRecord(mineToo)) {
      const out: Record<string, unknown> = { ...mineToo };
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (same(a[k], b[k])) continue;
        if (key === 'scripts' && !same(mineToo[k], a[k]) && !same(mineToo[k], b[k]))
          kept.push(`${key}.${k}`);
        else if (key === 'pnpm' && [a[k], b[k], mineToo[k]].every(Array.isArray))
          out[k] = joinLists(...([a[k], b[k], mineToo[k]] as [unknown[], unknown[], unknown[]]));
        else if (k in b) out[k] = b[k];
        else delete out[k];
      }
      result[key] = /ependencies$/.test(key) ? sorted(out) : out;
    } else if (b === undefined) delete result[key];
    else result[key] = b;
  }
  writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  return kept;
}

/** In name order, as pnpm keeps a manifest's dependencies. */
export const sorted = <T>(record: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(record).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)));

/** `mine`, without what `was` → `will` takes away and with what it adds. */
const joinLists = (was: unknown[], will: unknown[], mine: unknown[]) => [
  ...mine.filter((x) => will.includes(x) || !was.includes(x)),
  ...will.filter((x) => !was.includes(x) && !mine.includes(x)),
];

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
