import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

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
 * Copies the starter (a monorepo: apps/api, apps/web, apps/mobile and the packages they share) into
 * `targetDir` and makes it the project's own: its name and scope, the published @rawasi versions,
 * the name people see, the phone app's identifiers and `.gitignore`. Returns the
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
  const scope = `${scopeOf(name)}/`;

  cpSync(template, target, { recursive: true, filter: (src) => !skipped(src) });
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
