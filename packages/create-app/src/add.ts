import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FEATURE_NAMES, FEATURES, type FeatureName } from './features';
import { CreateAppError, missingNeeds, ownVersion } from './index';
import {
  DOCUMENT,
  type Merged,
  mergeTrees,
  MIGRATION,
  MIGRATIONS,
  read,
  readManifest,
  remake,
  type RemakeOptions,
  sorted,
  stamp,
} from './merge';

/** `features` with every feature they need (and those need), in the starter's order. */
export function withNeeds(features: readonly FeatureName[]): FeatureName[] {
  let all = [...features];
  for (let missing = missingNeeds(all); missing.length > 0; missing = missingNeeds(all))
    all = [...all, ...missing.map((m) => m.needs)];
  return FEATURE_NAMES.filter((f) => all.includes(f));
}

export interface AddOptions extends RemakeOptions {
  /** The features to add; the ones they need come with them. */
  features: readonly FeatureName[];
  /** For the new migrations' folder names. */
  now?: Date;
  /** For the new secrets (tests). */
  random?: (bytes: number) => Buffer;
}

export interface Added extends Merged {
  /** Every feature the project now has. */
  features: FeatureName[];
  /** The ones added: those asked for, and what they need. */
  added: FeatureName[];
  /** The feature's migrations, renamed to run after the project's own. */
  migrations: string[];
  /** Settings added to apps/api/.env (new ones, with fresh secrets). */
  env: string[];
  /** The first administrator, when accounts came with these features. */
  admin?: { email: string; password: string };
}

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

  const work = mkdtempSync(join(tmpdir(), 'rawasi-add-'));
  try {
    const before = remake(o, join(work, 'before'));
    const after = remake(o, join(work, 'after'), { features });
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

    const migration = (path: string) =>
      path.startsWith(`${MIGRATIONS}/`) && MIGRATION.test(path.split('/')[4] ?? '');
    mergeTrees(
      {
        root: o.root,
        before,
        after,
        skip: (path) => migration(path) || path === TYPES,
        label: 'the feature',
      },
      result,
    );

    for (const path of completeDependencies(o.root, after, added))
      if (![...result.written, ...result.merged].includes(path)) result.merged.push(path);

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

/**
 * Adds the packages the added features are written with that the project still lacks. Both of the
 * starter's trees have one that the project's own features use too; a project made before that
 * package was there does not, and no version of the project's own has it: this one is asked for.
 * Answers with the manifests it changed.
 */
function completeDependencies(
  root: string,
  after: string,
  added: readonly FeatureName[],
): string[] {
  type Pkg = Record<'dependencies' | 'devDependencies', Record<string, string> | undefined>;
  const changed = new Set<string>();
  for (const [path, names] of added.flatMap((f) => Object.entries(FEATURES[f].dependencies))) {
    if (!existsSync(join(root, path)) || !existsSync(join(after, path))) continue;
    const [mine, starter] = [root, after].map(
      (dir) => JSON.parse(readFileSync(join(dir, path), 'utf8')) as Pkg,
    ) as [Pkg, Pkg];
    for (const name of names) {
      const field = starter.dependencies?.[name] ? 'dependencies' : 'devDependencies';
      const range = starter[field]?.[name];
      if (!range || mine.dependencies?.[name] || mine.devDependencies?.[name]) continue;
      mine[field] = sorted({
        ...mine[field],
        [name]: name.startsWith('@rawasi/') ? `^${ownVersion()}` : range,
      });
      changed.add(path);
      writeFileSync(join(root, path), `${JSON.stringify(mine, null, 2)}\n`);
    }
  }
  return [...changed];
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
