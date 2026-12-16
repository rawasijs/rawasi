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
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The starter's apps. The API is always there: the web app, the phone app and the public site are
 * its clients.
 */
export type AppName = 'api' | 'web' | 'mobile' | 'site';
export const APP_NAMES: readonly AppName[] = ['api', 'web', 'mobile', 'site'];

/**
 * Where the project's PostgreSQL runs in development: `docker` (the starter's docker-compose.yml,
 * with Mailpit for emails) or `local` (one the developer runs, at their `DATABASE_URL`).
 */
export type Database = 'docker' | 'local';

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
   * Where PostgreSQL runs (default `docker`): it decides what `pnpm db:setup` and `pnpm dev` start.
   */
  database?: Database;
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
  '',
]);

export class CreateAppError extends Error {}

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
  const scope = `${scopeOf(name)}/`;

  cpSync(template, target, { recursive: true, filter: (src) => !skipped(src) });
  trimApps(target, apps);
  setScripts(target, apps, options.database ?? 'docker');
  for (const [from, to] of Object.entries(RENAMES)) {
    if (existsSync(join(target, from))) renameSync(join(target, from), join(target, to));
  }

  // The project's own packages are @<scope>/…, wherever the starter names them.
  for (const file of files(target)) {
    if (!TEXT.has(extname(file)) && basename(file) !== 'Dockerfile') continue;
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
    if (at >= 0) writeFileSync(ci, text.slice(0, at + 1));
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
}

export interface PreparedEnv {
  /** The file written, `apps/api/.env`. */
  file: string;
  adminEmail: string;
  /** Printed once by the CLI; kept only in the file. */
  adminPassword: string;
}

/**
 * Writes `apps/api/.env` from its `.env.example`, with fresh secrets: `JWT_SECRET`,
 * `ENCRYPTION_KEYS` (one key, `k1`) and the first administrator's password. Never overwrites an
 * `.env` that exists. `random` is for tests.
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
  const text = readFileSync(example, 'utf8')
    .split('\n')
    .map((line) => {
      const key = /^([A-Z0-9_]+)=/.exec(line)?.[1];
      if (key === 'ADMIN_EMAIL' && !options.adminEmail) adminEmail = line.slice(key.length + 1);
      return key && key in set ? `${key}=${set[key]}` : line;
    })
    .join('\n');
  writeFileSync(file, text, { mode: 0o600 });
  return { file, adminEmail, adminPassword };
}

/** The apps `pnpm dev` starts together: all but the phone app (Expo wants its own terminal). */
const DEV_TOGETHER: readonly AppName[] = ['api', 'web', 'site'];

/**
 * The root's `db:setup` and `dev`, for the apps kept and where PostgreSQL runs: with Docker, both
 * start the containers first.
 */
function setScripts(target: string, apps: readonly AppName[], database: Database) {
  const root = join(target, '_package.json');
  if (!existsSync(root)) return;
  const pkg = readJson<{ scripts?: Record<string, string> }>(root);
  if (!pkg.scripts) return;
  const docker = database === 'docker';
  if (pkg.scripts['db:setup'])
    pkg.scripts['db:setup'] = `node scripts/setup.mjs${docker ? ' --docker' : ''}`;
  if (pkg.scripts.dev) {
    const filters = DEV_TOGETHER.filter((a) => apps.includes(a))
      .map((a) => `--filter ./apps/${a}`)
      .join(' ');
    pkg.scripts.dev = `${docker ? 'docker compose up -d --wait && ' : ''}pnpm --parallel ${filters} dev`;
  }
  writeJson(root, pkg);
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
  /** `pnpm db:setup` already ran. */
  ready?: boolean;
  vendored?: boolean;
}): string[] {
  const has = (a: AppName) => o.apps.includes(a);
  const docker = (o.database ?? 'docker') === 'docker';
  const steps: [command: string, note?: string][] = [];
  if (o.dir !== '.') steps.push([`cd ${o.dir}`]);
  if (o.vendored) steps.push(['# the @rawasi packages are in vendor/']);
  if (!o.installed) steps.push(['pnpm install']);
  if (!o.ready)
    steps.push([
      'pnpm db:setup',
      docker ? 'Docker: PostgreSQL, Mailpit, tables, first admin' : 'tables, first admin',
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
