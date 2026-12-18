import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURE_NAMES, FEATURES, type FeatureName, settleProject } from './features';

export {
  cutOpenApi,
  cutTypes,
  FEATURE_NAMES,
  FEATURES,
  FeatureMarkerError,
  matchPaths,
  settleFeatures,
  type Feature,
  type FeatureName,
  type OpenApiCut,
  type OpenApiDocument,
} from './features';

/**
 * The starter's apps. The API is always there: the web app, the phone app and the public site are
 * its clients.
 */
export type AppName = 'api' | 'web' | 'mobile' | 'site';
export const APP_NAMES: readonly AppName[] = ['api', 'web', 'mobile', 'site'];

/**
 * Where the project's PostgreSQL runs in development: `embedded` (the project's own, from the
 * `embedded-postgres` package: no Docker, nothing installed; `rawasi db start`), `docker` (the
 * starter's docker-compose.yml, with Mailpit for emails) or `local` (one the developer runs, at
 * their `DATABASE_URL`).
 */
export type Database = 'embedded' | 'docker' | 'local';
export const DATABASES: readonly Database[] = ['embedded', 'docker', 'local'];

/** The ports a project's database services take on this computer, as the starter has them. */
export const DEFAULT_PORTS = {
  embedded: 54329,
  postgres: 5432,
  smtp: 1025,
  mailpit: 8025,
} as const;

/**
 * The ports to give the project's database services (free ones, picked by the CLI): the project's
 * own PostgreSQL, or Docker's PostgreSQL and Mailpit (its SMTP and its page).
 */
export interface Ports {
  embedded?: number;
  postgres?: number;
  smtp?: number;
  mailpit?: number;
}

export interface CreateAppOptions {
  /** Where the project goes; must not exist, or be empty. */
  targetDir: string;
  /**
   * The root package's name (default: the folder's name). Its scope, or the name itself, becomes
   * the scope of the project's own packages: `acme` → `@acme/api`, `@acme/web`, `@acme/shared`.
   */
  name?: string;
  /** The name people see in the apps (default: the starter's «التطبيق»). */
  title?: string;
  /** The starter to copy (default: the one published with this package). */
  templateDir?: string;
  /** The @rawasi version the project depends on (default: this package's own). */
  version?: string;
  /**
   * The apps to keep (default: all four). The API is always kept; without the web app, the phone
   * app and the public site, the packages only they use (api-client, shared, strings, tokens) go
   * too.
   */
  apps?: readonly AppName[];
  /**
   * Where PostgreSQL runs (default `embedded`): it decides what `pnpm db:setup` and `pnpm dev`
   * start, and what `DATABASE_URL` the API's `.env.example` names.
   */
  database?: Database;
  /** Ports other than the starter's, when something on this computer holds those. */
  ports?: Ports;
  /**
   * The features to keep (default: all). The rest is left out: its API module and tables, its
   * screens and words, its settings and dependencies. The public site needs `cms`.
   */
  features?: readonly FeatureName[];
}

/** npm's rules for a package name, scoped or not. */
const NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]{0,213}$/;

/** The scope the starter's own packages carry, replaced by the project's. */
const STARTER_SCOPE = '@starter/';

/** The name people see, as the starter has it in its three places. */
const STARTER_TITLE = 'التطبيق';

/**
 * Files kept in the starter under another name: npm drops the dotted ones from a published
 * package, and a real workspace file or root manifest inside the platform's repository would
 * take its apps out of the platform's own workspace.
 */
const RENAMES: Record<string, string> = {
  _gitignore: '.gitignore',
  '_package.json': 'package.json',
  '_pnpm-workspace.yaml': 'pnpm-workspace.yaml',
};

/** What a checkout of the starter holds that a new project must not get: builds, caches, secrets. */
const SKIP = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.env',
  '.expo',
  '.react-router',
  'test-results',
  'playwright-report',
]);

/** The public site's build (React Router writes it to `build/`). */
const SITE_BUILD = join('apps', 'site', 'build');

/** Files whose text may name the starter's packages. */
const TEXT = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.md',
  '.yml',
  '.yaml',
  '.css',
  '.html',
  '.example',
  // Migrations: a table's column that only a feature has sits in its block.
  '.sql',
  '',
]);

export class CreateAppError extends Error {}

/** Whether the starter's file at `path` is text it may change (code, settings, docs, schema). */
const isText = (path: string) =>
  TEXT.has(extname(path)) || basename(path) === 'Dockerfile' || path.endsWith('.prisma');

/**
 * Whether a starter path is left behind: see `SKIP`, plus the generated Prisma client, the public
 * site's build and the API's uploads in development.
 */
export function skipped(path: string): boolean {
  return (
    SKIP.has(basename(path)) ||
    path.endsWith('.tsbuildinfo') ||
    path.endsWith(`${sep}src${sep}generated`) ||
    path.endsWith(`${sep}${SITE_BUILD}`) ||
    path.endsWith(`${sep}${join('apps', 'api', 'storage')}`)
  );
}

function packageRoot(): string {
  // dist/index.js or src/index.ts → the package folder.
  const here = typeof __dirname === 'string' ? __dirname : dirname(fileURLToPath(import.meta.url));
  return resolve(here, '..');
}

function ownVersion(): string {
  const pkg = JSON.parse(readFileSync(join(packageRoot(), 'package.json'), 'utf8')) as {
    version: string;
  };
  return pkg.version;
}

/** `acme` → `@acme`; `@acme/platform` → `@acme`. */
export function scopeOf(name: string): string {
  return name.startsWith('@') ? name.slice(0, name.indexOf('/')) : `@${name}`;
}

/**
 * The @rawasi packages' workspace links (`workspace:^`) become the published version they all
 * share; the project's own packages keep theirs (`workspace:*`).
 */
export function pinWorkspaceDeps(
  deps: Record<string, string> | undefined,
  version: string,
): Record<string, string> | undefined {
  if (!deps) return deps;
  return Object.fromEntries(
    Object.entries(deps).map(([k, v]) => [
      k,
      k.startsWith('@rawasi/') && v.startsWith('workspace:') ? `^${version}` : v,
    ]),
  );
}

/** The phone app's names, from the project's: a URL-safe slug and a store identifier. */
export function mobileIds(name: string): { slug: string; bundleId: string } {
  const bare = name.includes('/') ? name.slice(name.indexOf('/') + 1) : name;
  const slug = bare.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'app';
  const word = slug.replace(/[^a-z0-9]/g, '');
  return { slug, bundleId: `sa.${/^[a-z]/.test(word) ? word : `app${word}`}.app` };
}

function* files(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

const readJson = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T;
const writeJson = (path: string, value: unknown) =>
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');

/**
 * Copies the starter (a monorepo: apps/api, apps/web, apps/mobile, apps/site and the packages they
 * share) into `targetDir` and makes it the project's own: its name and scope, the published
 * @rawasi versions, the name people see, the phone app's identifiers and `.gitignore`. Returns the
 * project's folder.
 */
export function createApp(options: CreateAppOptions): string {
  const target = resolve(options.targetDir);
  const name = options.name ?? basename(target);
  if (!NAME.test(name)) throw new CreateAppError(`"${name}" is not a valid package name`);
  if (existsSync(target) && readdirSync(target).length > 0)
    throw new CreateAppError(`${target} is not empty`);
  const template = options.templateDir ?? join(packageRoot(), 'template');
  if (!existsSync(join(template, '_package.json')))
    throw new CreateAppError(`No starter at ${template}`);
  const version = options.version ?? ownVersion();
  const apps = normalizeApps(options.apps ?? APP_NAMES);
  const features = normalizeFeatures(options.features ?? FEATURE_NAMES);
  if (apps.includes('site') && !features.includes('cms'))
    throw new CreateAppError(
      "The public site shows the CMS's content: keep cms, or leave the site out",
    );
  const scope = `${scopeOf(name)}/`;

  cpSync(template, target, { recursive: true, filter: (src) => !skipped(src) });
  trimApps(target, apps);
  settleDeploy(target, apps);
  settleProject(
    target,
    features,
    [...files(target)].filter((f) => isText(f)),
  );
  setDatabase(target, {
    apps,
    database: options.database ?? 'embedded',
    name,
    ports: options.ports ?? {},
  });
  for (const [from, to] of Object.entries(RENAMES)) {
    if (existsSync(join(target, from))) renameSync(join(target, from), join(target, to));
  }

  // The project's own packages are @<scope>/…, wherever the starter names them.
  for (const file of files(target)) {
    if (!isText(file)) continue;
    const text = readFileSync(file, 'utf8');
    if (text.includes(STARTER_SCOPE)) writeFileSync(file, text.replaceAll(STARTER_SCOPE, scope));
  }

  // Every manifest: the @rawasi versions published; the root: the project's name.
  for (const file of files(target)) {
    if (basename(file) !== 'package.json') continue;
    const pkg = readJson<
      Record<string, unknown> & {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      }
    >(file);
    pkg.dependencies = pinWorkspaceDeps(pkg.dependencies, version);
    pkg.devDependencies = pinWorkspaceDeps(pkg.devDependencies, version);
    if (file === join(target, 'package.json')) {
      pkg.name = name;
      pkg.version = '0.1.0';
      pkg.description = '';
      // How it was made: what `rawasi add` makes the starter again from, to add a feature later.
      pkg.rawasi = {
        version,
        apps,
        features,
        database: options.database ?? 'embedded',
        ...(options.title ? { title: options.title } : {}),
        ...(options.ports && Object.keys(options.ports).length ? { ports: options.ports } : {}),
      };
    }
    writeJson(file, pkg);
  }

  // The phone app: its store identifiers and its address scheme, from the project's name.
  const appJson = join(target, 'apps/mobile/app.json');
  if (existsSync(appJson)) {
    const { slug, bundleId } = mobileIds(name);
    const app = readJson<{
      expo: { name: string; slug: string; scheme: string; ios: object; android: object };
    }>(appJson);
    app.expo = {
      ...app.expo,
      name: options.title ?? app.expo.name,
      slug,
      scheme: slug,
      ios: { ...app.expo.ios, bundleIdentifier: bundleId },
      android: { ...app.expo.android, package: bundleId },
    };
    writeJson(appJson, app);
  }
  if (options.title) setTitle(target, options.title);

  const readme = join(target, 'README.md');
  if (existsSync(readme))
    writeFileSync(readme, readFileSync(readme, 'utf8').replace(/^# app$/m, `# ${name}`));
  return target;
}

/** The name people see: the apps' copy, the web page's title and the API's emails. */
function setTitle(target: string, title: string) {
  const strings = join(target, 'packages/strings/src/ar.ts');
  const before = `app: { name: '${STARTER_TITLE}' }`;
  if (existsSync(strings))
    writeFileSync(
      strings,
      readFileSync(strings, 'utf8').replace(
        before,
        `app: { name: '${title.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' }`,
      ),
    );
  // The API names the app in emails and authenticator apps (a `"` inside would end the value).
  const env = join(target, 'apps/api/.env.example');
  if (existsSync(env))
    writeFileSync(
      env,
      readFileSync(env, 'utf8').replace(
        `APP_NAME=${STARTER_TITLE}`,
        `APP_NAME="${title.replace(/"/g, "'")}"`,
      ),
    );
  const html = join(target, 'apps/web/index.html');
  const escaped = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (existsSync(html))
    writeFileSync(
      html,
      readFileSync(html, 'utf8').replace(
        `<title>${STARTER_TITLE}</title>`,
        `<title>${escaped}</title>`,
      ),
    );
}

/** The features in the starter's order; an unknown name is refused. */
function normalizeFeatures(features: readonly string[]): FeatureName[] {
  for (const f of features)
    if (!(FEATURE_NAMES as readonly string[]).includes(f))
      throw new CreateAppError(`"${f}" is not a feature: choose from ${FEATURE_NAMES.join(', ')}`);
  const kept = FEATURE_NAMES.filter((f) => features.includes(f));
  const [missing] = missingNeeds(kept);
  if (missing)
    throw new CreateAppError(
      `${missing.feature} needs ${missing.needs}: keep ${missing.needs}, or leave ${missing.feature} out`,
    );
  return kept;
}

/** What the features chosen need and lack: each feature with one it cannot go without. */
export function missingNeeds(
  features: readonly FeatureName[],
): { feature: FeatureName; needs: FeatureName }[] {
  return features.flatMap((feature) =>
    (FEATURES[feature].needs ?? [])
      .filter((n) => !features.includes(n))
      .map((needs) => ({ feature, needs })),
  );
}

/**
 * `--features` as typed: `all`, `none`, or names separated by commas (`cms`, `billing,cms`).
 */
export function parseFeatures(text: string): FeatureName[] {
  const parts = text
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) throw new CreateAppError('--features needs all, none or names');
  if (parts.includes('none')) {
    if (parts.length > 1) throw new CreateAppError('--features none goes alone');
    return [];
  }
  return normalizeFeatures(parts.includes('all') ? FEATURE_NAMES : parts);
}

/** The apps in the starter's order, the API always among them; an unknown name is refused. */
function normalizeApps(apps: readonly string[]): AppName[] {
  for (const a of apps)
    if (!(APP_NAMES as readonly string[]).includes(a))
      throw new CreateAppError(`"${a}" is not an app: choose from ${APP_NAMES.join(', ')}`);
  return APP_NAMES.filter((a) => a === 'api' || apps.includes(a));
}

/**
 * `--apps` as typed: `all`, or names separated by commas (`web,mobile`, `api,web`). The API comes
 * with any choice.
 */
export function parseApps(text: string): AppName[] {
  const parts = text
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) throw new CreateAppError('--apps needs at least one app');
  return normalizeApps(parts.includes('all') ? APP_NAMES : parts);
}

/** The packages only the client apps (web, phone, site) use: an API alone does not need them. */
const CLIENT_PACKAGES = ['api-client', 'shared', 'strings', 'tokens'];

/**
 * Takes out the apps not chosen, and what only they use: their folders, their root scripts, the
 * web app's browser tests in CI and their lines in the README's map and commands.
 */
function trimApps(target: string, apps: readonly AppName[]) {
  const gone = APP_NAMES.filter((a) => !apps.includes(a));
  if (gone.length === 0) return;
  const clientless = !apps.some((a) => a !== 'api');
  const folders = [
    ...gone.map((a) => `apps/${a}`),
    ...(clientless ? CLIENT_PACKAGES.map((p) => `packages/${p}`) : []),
  ];
  for (const f of folders) rmSync(join(target, f), { recursive: true, force: true });

  const root = join(target, '_package.json');
  if (existsSync(root)) {
    const pkg = readJson<{ scripts?: Record<string, string> }>(root);
    for (const a of gone) delete pkg.scripts?.[`dev:${a}`];
    writeJson(root, pkg);
  }

  const ci = join(target, '.github/workflows/ci.yml');
  if (gone.includes('web') && existsSync(ci)) {
    const text = readFileSync(ci, 'utf8');
    const at = text.indexOf('\n  web-e2e:\n');
    // The job is the file's last, inside the accounts block: its start marker goes with it.
    if (at >= 0)
      writeFileSync(ci, text.slice(0, at + 1).replace(/\n {2}# rawasi:feature accounts\n+$/, '\n'));
  }

  const readme = join(target, 'README.md');
  if (existsSync(readme)) {
    const names = folders.map((f) => basename(f));
    const dropped = (line: string) =>
      names.some((n) => new RegExp(`^[├└]── ${n}/`).test(line)) ||
      gone.some((a) => line.includes(`pnpm dev:${a} `) || line.includes(`@starter/${a} `));
    const lines = readFileSync(readme, 'utf8')
      .split('\n')
      .filter((l) => !dropped(l));
    // The last entry of each list in the map keeps its corner.
    for (let i = 0; i < lines.length; i++)
      if (lines[i]!.startsWith('├── ') && !/^[├└]── /.test(lines[i + 1] ?? ''))
        lines[i] = `└── ${lines[i]!.slice(4)}`;
    writeFileSync(readme, lines.join('\n'));
  }

  // CLAUDE.md's map: the rows of what went, the rest of the table aligned again.
  const claude = join(target, 'CLAUDE.md');
  if (existsSync(claude)) {
    const lines = readFileSync(claude, 'utf8').split('\n');
    const goneRow = (l: string) => folders.some((f) => l.startsWith(`| \`${f}\``));
    if (lines.some(goneRow)) {
      const kept = lines.filter((l) => !goneRow(l));
      const first = kept.findIndex((l) => l.startsWith('| '));
      let last = first;
      while (kept[last + 1]?.startsWith('| ')) last++;
      kept.splice(first, last - first + 1, ...alignTable(kept.slice(first, last + 1)));
      writeFileSync(claude, kept.join('\n'));
    }
  }
}

const APP_START = /rawasi:app ([a-z]+)\s*$/;
const APP_END = /rawasi:app-end ([a-z]+)\s*$/;

/**
 * A file's text with its app blocks settled: the lines between `rawasi:app <app>` and
 * `rawasi:app-end <app>` (in any comment) stay when the project has the app and go when it does
 * not; the marker lines go either way. Blocks do not nest.
 */
export function settleApps(text: string, apps: readonly AppName[], file = 'the file'): string {
  const out: string[] = [];
  let open: { app: string; line: number } | undefined;
  text.split('\n').forEach((line, i) => {
    const start = APP_START.exec(line)?.[1];
    const end = APP_END.exec(line)?.[1];
    if (start) {
      if (open)
        throw new CreateAppError(`${file}:${i + 1}: rawasi:app ${start} inside ${open.app}`);
      if (!(APP_NAMES as readonly string[]).includes(start))
        throw new CreateAppError(`${file}:${i + 1}: ${start} is not an app`);
      open = { app: start, line: i + 1 };
      return;
    }
    if (end) {
      if (open?.app !== end)
        throw new CreateAppError(`${file}:${i + 1}: rawasi:app-end ${end} without its start`);
      open = undefined;
      return;
    }
    if (!open || apps.includes(open.app as AppName)) out.push(line);
  });
  if (open) throw new CreateAppError(`${file}:${open.line}: rawasi:app ${open.app} never ends`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

/** The production stack (deploy/) for the apps kept: their services, domains and routes. */
function settleDeploy(target: string, apps: readonly AppName[]) {
  const dir = join(target, 'deploy');
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const file = join(dir, name);
    const text = readFileSync(file, 'utf8');
    if (text.includes('rawasi:app')) writeFileSync(file, settleApps(text, apps, `deploy/${name}`));
  }
}

/**
 * A Markdown table laid out as Prettier does: every cell padded to its column's widest, the
 * separator row in dashes as wide.
 */
export function alignTable(rows: readonly string[]): string[] {
  const cells = rows.map((r) =>
    r
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split(' | ')
      .map((c) => c.trim()),
  );
  const widths = cells[0]!.map((_, i) =>
    Math.max(...cells.map((row, r) => (r === 1 ? 3 : (row[i] ?? '').length))),
  );
  return cells.map(
    (row, r) =>
      `| ${widths.map((w, i) => (r === 1 ? '-'.repeat(w) : (row[i] ?? '').padEnd(w))).join(' | ')} |`,
  );
}

export interface PreparedEnv {
  /** The file written, `apps/api/.env`. */
  file: string;
  /** The first administrator, in a project with accounts: printed once by the CLI, kept only in the file. */
  admin?: { email: string; password: string };
}

/**
 * Writes `apps/api/.env` from its `.env.example`, with fresh secrets where it asks for them (with
 * accounts: `JWT_SECRET`, `ENCRYPTION_KEYS` with one key, `k1`, and the first administrator's
 * password). Never overwrites an `.env` that exists. `random` is for tests.
 */
export function prepareEnv(
  target: string,
  options: {
    adminEmail?: string;
    /** Other settings to write (`DATABASE_URL`, `EMAIL_DRIVER`…). */
    values?: Record<string, string>;
    random?: (bytes: number) => Buffer;
  } = {},
): PreparedEnv {
  const random = options.random ?? randomBytes;
  const example = join(target, 'apps/api/.env.example');
  const file = join(target, 'apps/api/.env');
  if (!existsSync(example)) throw new CreateAppError(`No ${relative(target, example)}`);
  if (existsSync(file)) throw new CreateAppError(`${relative(target, file)} already exists`);
  const adminPassword = random(18).toString('base64url');
  const set: Record<string, string> = {
    ...options.values,
    JWT_SECRET: random(48).toString('base64url'),
    ENCRYPTION_KEYS: `k1:${random(32).toString('base64')}`,
    ADMIN_PASSWORD: adminPassword,
    ...(options.adminEmail ? { ADMIN_EMAIL: options.adminEmail } : {}),
  };
  let adminEmail = options.adminEmail ?? '';
  let hasAdmin = false;
  const text = readFileSync(example, 'utf8')
    .split('\n')
    .map((line) => {
      const key = /^([A-Z0-9_]+)=/.exec(line)?.[1];
      if (key === 'ADMIN_EMAIL' && !options.adminEmail) adminEmail = line.slice(key.length + 1);
      if (key === 'ADMIN_PASSWORD') hasAdmin = true;
      return key && key in set ? `${key}=${set[key]}` : line;
    })
    .join('\n');
  writeFileSync(file, text, { mode: 0o600 });
  return { file, ...(hasAdmin ? { admin: { email: adminEmail, password: adminPassword } } : {}) };
}

/** The apps `pnpm dev` starts together: all but the phone app (Expo wants its own terminal). */
const DEV_TOGETHER: readonly AppName[] = ['api', 'web', 'site'];

/** The package that brings the project's own PostgreSQL, and its platform builds (no install script). */
const EMBEDDED = 'embedded-postgres';
const EMBEDDED_PLATFORMS = '@embedded-postgres/';

/** `KEY=value` lines of a .env file, set (a key not there is left out). */
function setEnvLines(text: string, values: Record<string, string>): string {
  return text
    .split('\n')
    .map((line) => {
      const key = /^([A-Z0-9_]+)=/.exec(line)?.[1];
      return key && key in values ? `${key}=${values[key]}` : line;
    })
    .join('\n');
}

/**
 * Where the project's PostgreSQL runs: the root's `db:setup`, `db:start`, `db:stop` and `dev`, the
 * `embedded-postgres` devDependency (only for the project's own), docker-compose.yml (only with
 * Docker, on the ports given) and the `DATABASE_URL` (and emails) in the API's `.env.example`.
 */
function setDatabase(
  target: string,
  o: { apps: readonly AppName[]; database: Database; name: string; ports: Ports },
) {
  const root = join(target, '_package.json');
  if (existsSync(root)) {
    const pkg = readJson<{
      scripts?: Record<string, string>;
      devDependencies?: Record<string, string>;
      pnpm?: { ignoredBuiltDependencies?: string[] };
    }>(root);
    const scripts = pkg.scripts ?? {};
    const filters = DEV_TOGETHER.filter((a) => o.apps.includes(a))
      .map((a) => `--filter ./apps/${a}`)
      .join(' ');
    const together = `pnpm --parallel ${filters} dev`;
    if (o.database === 'embedded') {
      scripts['db:setup'] = 'node scripts/setup.mjs --embedded';
      scripts['db:start'] = 'rawasi db start';
      scripts['db:stop'] = 'rawasi db stop';
      scripts.dev = `rawasi db start && ${together}`;
    } else {
      delete pkg.devDependencies?.[EMBEDDED];
      if (pkg.pnpm?.ignoredBuiltDependencies)
        pkg.pnpm.ignoredBuiltDependencies = pkg.pnpm.ignoredBuiltDependencies.filter(
          (d) => !d.startsWith(EMBEDDED_PLATFORMS),
        );
      if (o.database === 'docker') {
        scripts['db:setup'] = 'node scripts/setup.mjs --docker';
        scripts['db:start'] = 'docker compose up -d --wait';
        scripts['db:stop'] = 'docker compose stop';
        scripts.dev = `docker compose up -d --wait && ${together}`;
      } else {
        scripts['db:setup'] = 'node scripts/setup.mjs';
        delete scripts['db:start'];
        delete scripts['db:stop'];
        scripts.dev = together;
      }
    }
    // The starter lists them in order (db:setup, db:start, db:stop): set in place, they keep it.
    pkg.scripts = scripts;
    writeJson(root, pkg);
  }

  const compose = join(target, 'docker-compose.yml');
  if (o.database !== 'docker') rmSync(compose, { force: true });
  else if (existsSync(compose)) {
    const host = (port: number | undefined, starter: number) => `'${port ?? starter}:${starter}'`;
    writeFileSync(
      compose,
      readFileSync(compose, 'utf8')
        .replace(`ports: ['5432:5432']`, `ports: [${host(o.ports.postgres, 5432)}]`)
        .replace(
          `ports: ['1025:1025', '8025:8025']`,
          `ports: [${host(o.ports.smtp, 1025)}, ${host(o.ports.mailpit, 8025)}]`,
        ),
    );
  }

  const example = join(target, 'apps/api/.env.example');
  if (existsSync(example)) {
    const values: Record<string, string> =
      o.database === 'embedded'
        ? {
            DATABASE_URL: `postgresql://app:app@127.0.0.1:${o.ports.embedded ?? DEFAULT_PORTS.embedded}/app`,
          }
        : o.database === 'docker'
          ? {
              DATABASE_URL: `postgresql://app:app@127.0.0.1:${o.ports.postgres ?? DEFAULT_PORTS.postgres}/app`,
              EMAIL_DRIVER: 'smtp',
              SMTP_PORT: String(o.ports.smtp ?? DEFAULT_PORTS.smtp),
            }
          : { DATABASE_URL: defaultDatabaseUrl(o.name) };
    writeFileSync(example, setEnvLines(readFileSync(example, 'utf8'), values));
  }
}

/** Whether `version` (Node's, `22.12.0`) is at least `least`. */
export function nodeAtLeast(version: string, least = '22.12.0'): boolean {
  const parts = (v: string) => v.replace(/^v/, '').split('.').map(Number);
  const [a, b] = [parts(version), parts(least)];
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return true;
}

/** Whether a program could listen on `port` here (on every address, as Docker does). */
export function portFree(port: number): Promise<boolean> {
  const listens = (host: string) =>
    new Promise<boolean>((done) => {
      const server = createServer();
      server.once('error', () => done(false));
      server.listen({ port, host, exclusive: true }, () => server.close(() => done(true)));
    });
  return listens('127.0.0.1').then((local) => (local ? listens('0.0.0.0') : false));
}

/** The first free port from `from` up to `to`; `undefined` when every one is taken. */
export async function freePort(from: number, to = from + 70): Promise<number | undefined> {
  for (let port = from; port <= to; port++) if (await portFree(port)) return port;
  return undefined;
}

/** Whether `text` is a PostgreSQL address Prisma takes: `postgresql://user:pass@host:5432/db`. */
export function isDatabaseUrl(text: string): boolean {
  try {
    const url = new URL(text.trim());
    return /^postgres(ql)?:$/.test(url.protocol) && url.hostname !== '' && url.pathname.length > 1;
  } catch {
    return false;
  }
}

/** A database of the project's own name on a local PostgreSQL: `acme-app` → `acme_app`. */
export function defaultDatabaseUrl(name: string): string {
  const bare = name.includes('/') ? name.slice(name.indexOf('/') + 1) : name;
  const db = bare.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'app';
  return `postgresql://postgres:postgres@localhost:5432/${db}`;
}

/** The commands that start the project, for the apps it has and where its database runs. */
export function nextSteps(o: {
  dir: string;
  apps: readonly AppName[];
  database?: Database;
  installed?: boolean;
  /** Prettier already laid out the code for the project's name (it comes with the install). */
  formatted?: boolean;
  /** `pnpm db:setup` already ran. */
  ready?: boolean;
  vendored?: boolean;
  /** The project has accounts (and so a first administrator); by default it does. */
  accounts?: boolean;
}): string[] {
  const has = (a: AppName) => o.apps.includes(a);
  const database = o.database ?? 'embedded';
  const steps: [command: string, note?: string][] = [];
  if (o.dir !== '.') steps.push([`cd ${o.dir}`]);
  if (o.vendored) steps.push(['# the @rawasi packages are in vendor/']);
  if (!o.installed) steps.push(['pnpm install']);
  if (!o.formatted) steps.push(['pnpm format', "the code laid out for the project's name"]);
  const seeded = (o.accounts ?? true) ? 'tables, first admin' : 'tables';
  if (!o.ready)
    steps.push([
      'pnpm db:setup',
      database === 'embedded'
        ? `PostgreSQL in the project (no Docker), ${seeded}`
        : database === 'docker'
          ? `Docker: PostgreSQL, Mailpit, ${seeded}`
          : seeded,
    ]);
  const urls = [
    'API :3000/docs',
    has('web') ? 'web :5173' : null,
    has('site') ? 'site :5174' : null,
  ].filter(Boolean);
  steps.push(['pnpm dev', urls.join(', ')]);
  if (has('mobile')) steps.push(['pnpm dev:mobile', 'Expo, in a second terminal']);
  const width = Math.max(...steps.filter(([, n]) => n).map(([c]) => c.length));
  return steps.map(([c, n]) => (n ? `${c.padEnd(width)}  # ${n}` : c));
}
