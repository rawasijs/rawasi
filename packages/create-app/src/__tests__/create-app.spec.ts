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
import { execFileSync, spawnSync } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createApp,
  CreateAppError,
  defaultDatabaseUrl,
  type Engine,
  ENGINE_NAMES,
  engineOf,
  FEATURE_NAMES,
  freePort,
  isDatabaseUrl,
  mobileIds,
  missingNeeds,
  nextSteps,
  nodeAtLeast,
  parseApps,
  parseEngine,
  parseFeatures,
  pinWorkspaceDeps,
  portFree,
  prepareEnv,
  scopeOf,
  settleApps,
  settleEngine,
  type AppName,
  type FeatureName,
  skipped,
} from '../index';

const STARTER = resolve(__dirname, '../../../../templates/monorepo');

type Pkg = {
  name: string;
  version: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  pnpm?: { overrides?: Record<string, string> };
};
const readPkg = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as Pkg;

function* files(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

describe('createApp', () => {
  const dirs: string[] = [];
  const tmp = () => {
    const d = mkdtempSync(join(tmpdir(), 'create-app-'));
    dirs.push(d);
    return d;
  };
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it('copies the monorepo and makes it the project’s own', () => {
    const target = createApp({
      targetDir: join(tmp(), 'acme'),
      templateDir: STARTER,
      version: '1.2.3',
    });
    expect(readPkg(join(target, 'package.json'))).toMatchObject({ name: 'acme', version: '0.1.0' });
    expect(readFileSync(join(target, 'pnpm-workspace.yaml'), 'utf8')).toContain('apps/*');

    // The project's own packages carry its scope, linked in the workspace.
    const api = readPkg(join(target, 'apps/api/package.json'));
    const web = readPkg(join(target, 'apps/web/package.json'));
    expect(api.name).toBe('@acme/api');
    expect(web.name).toBe('@acme/web');
    expect(readPkg(join(target, 'apps/mobile/package.json')).name).toBe('@acme/mobile');
    expect(readPkg(join(target, 'apps/site/package.json')).name).toBe('@acme/site');
    expect(readPkg(join(target, 'packages/shared/package.json')).name).toBe('@acme/shared');
    expect(web.dependencies!['@acme/api-client']).toBe('workspace:*');
    expect(readPkg(join(target, 'package.json')).scripts!['dev:web']).toBe(
      'pnpm --filter @acme/web dev',
    );

    // The @rawasi packages at the version published with this CLI, in every manifest.
    expect(api.dependencies!['@rawasi/nest-auth']).toBe('^1.2.3');
    expect(web.dependencies!['@rawasi/react-hooks']).toBe('^1.2.3');
    expect(api.devDependencies!['@rawasi/tsconfig']).toBe('^1.2.3');
    expect(readPkg(join(target, 'package.json')).devDependencies!['@rawasi/make']).toBe('^1.2.3');

    // Nothing of the starter's names or the platform's workspace is left in a text file.
    for (const file of files(target)) {
      if (/\.(png|jpg|ico)$/.test(file)) continue;
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toContain('@starter/');
      if (file.endsWith('package.json'))
        expect(text, file).not.toMatch(/@rawasi\/[^"]+": "workspace:/);
    }
    expect(readFileSync(join(target, 'apps/web/src/api/client.ts'), 'utf8')).toContain(
      "from '@acme/api-client'",
    );
    expect(readFileSync(join(target, 'apps/api/Dockerfile'), 'utf8')).toContain(
      '--filter @acme/api',
    );

    // Dotted files under their real names; nothing built, cached or secret.
    expect(existsSync(join(target, '.gitignore'))).toBe(true);
    // The packages come from npm: no registry or token settings.
    expect(existsSync(join(target, '.npmrc'))).toBe(false);
    for (const gone of ['_gitignore', '_package.json', '_pnpm-workspace.yaml'])
      expect(existsSync(join(target, gone)), gone).toBe(false);
    for (const gone of [
      'node_modules',
      'apps/api/node_modules',
      'apps/api/dist',
      'apps/api/src/generated',
      'apps/web/dist',
      'apps/mobile/dist',
      'apps/mobile/.expo',
    ])
      expect(existsSync(join(target, gone)), gone).toBe(false);

    // The parts every app needs: the API's modules and migrations, the contract, the apps.
    expect(
      existsSync(join(target, 'apps/api/src/modules/organizations/organizations.service.ts')),
    ).toBe(true);
    expect(existsSync(join(target, 'apps/api/prisma/migrations/migration_lock.toml'))).toBe(true);
    expect(existsSync(join(target, 'apps/api/openapi.json'))).toBe(true);
    expect(existsSync(join(target, 'packages/api-types/src/schema.d.ts'))).toBe(true);
    expect(existsSync(join(target, 'apps/web/src/features/members/MembersPage.tsx'))).toBe(true);
    expect(existsSync(join(target, 'apps/mobile/src/app/(tabs)/members.tsx'))).toBe(true);
    expect(existsSync(join(target, 'apps/mobile/assets/images/icon.png'))).toBe(true);
    expect(readFileSync(join(target, 'README.md'), 'utf8')).toMatch(/^# acme$/m);
  });

  it('names the phone app after the project, and the apps by the title given', () => {
    const target = createApp({
      targetDir: join(tmp(), 'rent-app'),
      title: "مؤجّر 'برو'",
      templateDir: STARTER,
      version: '1.0.0',
    });
    const app = JSON.parse(readFileSync(join(target, 'apps/mobile/app.json'), 'utf8')) as {
      expo: {
        name: string;
        slug: string;
        scheme: string;
        ios: { bundleIdentifier: string; supportsTablet: boolean };
        android: { package: string };
      };
    };
    expect(app.expo).toMatchObject({
      name: "مؤجّر 'برو'",
      slug: 'rent-app',
      scheme: 'rent-app',
      ios: { bundleIdentifier: 'sa.rentapp.app', supportsTablet: true },
      android: { package: 'sa.rentapp.app' },
    });
    for (const words of ['ar.ts', 'en.ts'])
      expect(readFileSync(join(target, 'packages/strings/src', words), 'utf8')).toContain(
        "app: { name: 'مؤجّر \\'برو\\'' }",
      );
    expect(readFileSync(join(target, 'apps/web/index.html'), 'utf8')).toContain(
      "<title>مؤجّر 'برو'</title>",
    );
    expect(readFileSync(join(target, 'apps/api/.env.example'), 'utf8')).toContain(
      `APP_NAME="مؤجّر 'برو'"`,
    );
  });

  it('runs its e2e tests on fixed settings, whatever the project’s .env says', () => {
    // Prisma loads apps/api/.env into the tests' process: a project's own name there (`--title`)
    // or its open sign-up must not reach what the tests compare.
    const target = createApp({
      targetDir: join(tmp(), 'named'),
      title: 'مؤجّر',
      templateDir: STARTER,
      version: '1.0.0',
    });
    const setup = join(target, 'apps/api/test/e2e/env.ts');
    const run = spawnSync(
      process.execPath,
      [
        '--no-warnings',
        '--input-type=module',
        '-e',
        `await import(${JSON.stringify(pathToFileURL(setup).href)});` +
          'console.log(JSON.stringify([process.env.APP_NAME, process.env.SIGN_UP]));',
      ],
      { env: { ...process.env, APP_NAME: 'مؤجّر', SIGN_UP: 'open' }, encoding: 'utf8' },
    );
    expect(run.stderr).toBe('');
    expect(JSON.parse(run.stdout)).toEqual(['التطبيق', 'closed']);
  });

  it('takes a scoped name: its scope names the project’s packages', () => {
    const target = createApp({
      targetDir: join(tmp(), 'x'),
      name: '@acme/platform',
      templateDir: STARTER,
      version: '1.0.0',
    });
    expect(readPkg(join(target, 'package.json')).name).toBe('@acme/platform');
    expect(readPkg(join(target, 'apps/api/package.json')).name).toBe('@acme/api');
    expect(
      (
        JSON.parse(readFileSync(join(target, 'apps/mobile/app.json'), 'utf8')) as {
          expo: { slug: string };
        }
      ).expo.slug,
    ).toBe('platform');
  });

  it('accepts an empty folder but never overwrites files', () => {
    const empty = tmp();
    expect(() =>
      createApp({ targetDir: empty, name: 'ok', templateDir: STARTER, version: '1.0.0' }),
    ).not.toThrow();
    const busy = tmp();
    mkdirSync(join(busy, 'x'));
    writeFileSync(join(busy, 'x', 'keep.txt'), 'mine');
    expect(() =>
      createApp({ targetDir: join(busy, 'x'), templateDir: STARTER, version: '1.0.0' }),
    ).toThrow(CreateAppError);
    expect(readFileSync(join(busy, 'x', 'keep.txt'), 'utf8')).toBe('mine');
  });

  it('keeps only the apps chosen, and what only the left-out ones use goes with them', () => {
    const target = createApp({
      targetDir: join(tmp(), 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      apps: ['api', 'web'],
    });
    expect(existsSync(join(target, 'apps/mobile'))).toBe(false);
    expect(existsSync(join(target, 'apps/site'))).toBe(false);
    expect(existsSync(join(target, 'apps/web/src/app/router.tsx'))).toBe(true);
    // The web app still uses every shared package.
    for (const p of ['api-types', 'api-client', 'shared', 'strings', 'tokens'])
      expect(existsSync(join(target, 'packages', p)), p).toBe(true);
    const root = readPkg(join(target, 'package.json'));
    expect(root.scripts!['dev:mobile']).toBeUndefined();
    expect(root.scripts!['dev:site']).toBeUndefined();
    expect(root.scripts!['dev:web']).toBe('pnpm --filter @acme/web dev');
    const readme = readFileSync(join(target, 'README.md'), 'utf8');
    expect(readme).not.toMatch(/mobile\/\s+the phone app|pnpm dev:mobile /);
    expect(readme).not.toMatch(/site\/\s+the public site|pnpm dev:site /);
    expect(readme).toMatch(/^└── web\//m);
    expect(readFileSync(join(target, '.github/workflows/ci.yml'), 'utf8')).toContain('web-e2e:');
    // CLAUDE.md's map lists what is there, its table aligned as Prettier keeps it.
    const rows = readFileSync(join(target, 'CLAUDE.md'), 'utf8')
      .split('\n')
      .filter((l) => l.startsWith('| '));
    expect(rows.some((r) => r.startsWith('| `apps/mobile`'))).toBe(false);
    expect(rows.some((r) => r.startsWith('| `apps/site`'))).toBe(false);
    expect(rows.some((r) => r.startsWith('| `apps/web`'))).toBe(true);
    expect(new Set(rows.map((r) => r.length)).size).toBe(1);
  });

  it('keeps the packages the public site uses when it is the only client', () => {
    const target = createApp({
      targetDir: join(tmp(), 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      apps: ['api', 'site'],
    });
    expect(readdirSync(join(target, 'apps')).sort()).toEqual(['api', 'site']);
    for (const p of ['api-types', 'api-client', 'shared', 'strings', 'tokens'])
      expect(existsSync(join(target, 'packages', p)), p).toBe(true);
    const site = readPkg(join(target, 'apps/site/package.json'));
    expect(site.name).toBe('@acme/site');
    expect(site.dependencies!['@acme/api-client']).toBe('workspace:*');
    const root = readPkg(join(target, 'package.json'));
    expect(Object.keys(root.scripts!).filter((k) => k.startsWith('dev:'))).toEqual([
      'dev:api',
      'dev:site',
    ]);
    const readme = readFileSync(join(target, 'README.md'), 'utf8');
    expect(readme).toMatch(/^└── site\//m);
    expect(readme).not.toMatch(/pnpm dev:web |pnpm dev:mobile /);
    // No web app: no browser tests in CI.
    expect(readFileSync(join(target, '.github/workflows/ci.yml'), 'utf8')).not.toContain('web-e2e');
  });

  it('makes an API alone: no client apps, no packages only they use, no browser tests', () => {
    const target = createApp({
      targetDir: join(tmp(), 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      apps: ['api'],
    });
    expect(readdirSync(join(target, 'apps'))).toEqual(['api']);
    expect(readdirSync(join(target, 'packages'))).toEqual(['api-types']);
    const root = readPkg(join(target, 'package.json'));
    expect(Object.keys(root.scripts!).filter((k) => k.startsWith('dev:'))).toEqual(['dev:api']);
    const ci = readFileSync(join(target, '.github/workflows/ci.yml'), 'utf8');
    expect(ci).toContain('pnpm verify');
    expect(ci).not.toContain('web-e2e');
    const readme = readFileSync(join(target, 'README.md'), 'utf8');
    expect(readme).toMatch(/^└── api-types\//m);
    expect(readme).not.toContain('pnpm dev:web ');
    // The title still reaches the API's emails.
    expect(() =>
      createApp({ targetDir: join(tmp(), 'b'), templateDir: STARTER, apps: ['api'], title: 'ب' }),
    ).not.toThrow();
  });

  it('refuses an app it does not know', () => {
    expect(() =>
      createApp({
        targetDir: join(tmp(), 'x'),
        templateDir: STARTER,
        // @ts-expect-error: not an app
        apps: ['api', 'desktop'],
      }),
    ).toThrow(/not an app/);
  });

  it('refuses a bad name and a missing starter', () => {
    expect(() => createApp({ targetDir: join(tmp(), 'Bad Name'), templateDir: STARTER })).toThrow(
      /valid package name/,
    );
    expect(() => createApp({ targetDir: join(tmp(), 'x'), templateDir: tmp() })).toThrow(
      /No starter/,
    );
  });
});

describe('pinWorkspaceDeps', () => {
  it('pins the @rawasi links and leaves the project’s own and the rest', () => {
    expect(
      pinWorkspaceDeps(
        {
          '@rawasi/a': 'workspace:^',
          '@rawasi/b': 'workspace:*',
          '@acme/shared': 'workspace:*',
          c: '^2.0.0',
        },
        '0.6.0',
      ),
    ).toEqual({
      '@rawasi/a': '^0.6.0',
      '@rawasi/b': '^0.6.0',
      '@acme/shared': 'workspace:*',
      c: '^2.0.0',
    });
    expect(pinWorkspaceDeps(undefined, '1.0.0')).toBeUndefined();
  });
});

describe('names', () => {
  it('takes the scope from the project’s name', () => {
    expect(scopeOf('acme')).toBe('@acme');
    expect(scopeOf('@acme/platform')).toBe('@acme');
  });

  it('makes the phone app’s slug and store identifier from it', () => {
    expect(mobileIds('acme')).toEqual({ slug: 'acme', bundleId: 'sa.acme.app' });
    expect(mobileIds('@acme/rent.app_2')).toEqual({
      slug: 'rent-app-2',
      bundleId: 'sa.rentapp2.app',
    });
    expect(mobileIds('2go')).toEqual({ slug: '2go', bundleId: 'sa.app2go.app' });
  });

  it('leaves builds, caches, secrets and the generated client behind', () => {
    for (const p of ['a/node_modules', 'a/dist', 'a/.env', 'a/.expo', 'x/tsconfig.tsbuildinfo'])
      expect(skipped(p), p).toBe(true);
    expect(skipped(['apps', 'api', 'src', 'generated'].join(sep))).toBe(true);
    expect(skipped(['apps', 'api', 'src', 'modules'].join(sep))).toBe(false);
    // The public site's build and its generated route types; the API's uploads in development.
    for (const built of [
      ['apps', 'site', 'build'],
      ['apps', 'site', '.react-router'],
      ['apps', 'api', 'storage'],
    ])
      expect(skipped(['', 'repo', ...built].join(sep)), built.join('/')).toBe(true);
    expect(skipped(['', 'repo', 'apps', 'site', 'app'].join(sep))).toBe(false);
    expect(skipped('apps/api/.env.example')).toBe(false);
  });
});

describe('the starter', () => {
  it('carries the dependency fixes this repo pins (a new project passes `pnpm audit` too)', () => {
    const root = readPkg(resolve(__dirname, '../../../../package.json'));
    const starter = readPkg(join(STARTER, '_package.json'));
    // `exceljs` only checks this repo's own spreadsheets in tests: no project installs it.
    const shared = Object.entries(root.pnpm?.overrides ?? {}).filter(
      ([name]) => !name.startsWith('exceljs>'),
    );
    expect(starter.pnpm?.overrides).toEqual(Object.fromEntries(shared));
  });
});

describe('parseApps', () => {
  it('reads all, or names separated by commas, always with the API, in the starter’s order', () => {
    expect(parseApps('all')).toEqual(['api', 'web', 'mobile', 'site']);
    expect(parseApps('mobile, web')).toEqual(['api', 'web', 'mobile']);
    expect(parseApps('site,web')).toEqual(['api', 'web', 'site']);
    expect(parseApps('web')).toEqual(['api', 'web']);
    expect(parseApps('API')).toEqual(['api']);
  });

  it('refuses nothing and an unknown name', () => {
    expect(() => parseApps(' , ')).toThrow(CreateAppError);
    expect(() => parseApps('api,desktop')).toThrow(/"desktop" is not an app/);
  });
});

describe('prepareEnv', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const project = (example: string) => {
    const d = mkdtempSync(join(tmpdir(), 'create-env-'));
    dirs.push(d);
    mkdirSync(join(d, 'apps/api'), { recursive: true });
    writeFileSync(join(d, 'apps/api/.env.example'), example);
    return d;
  };
  const random = (n: number) => Buffer.alloc(n, 7);

  it('writes .env from the example with fresh secrets and the administrator’s password', () => {
    const d = project(
      '# a comment\nJWT_SECRET=\nENCRYPTION_KEYS=\nAPP_NAME=x\nADMIN_EMAIL=admin@example.com\nADMIN_PASSWORD=\n',
    );
    const made = prepareEnv(d, { random });
    const env = readFileSync(join(d, 'apps/api/.env'), 'utf8');
    expect(env).toContain('# a comment\n');
    expect(env).toContain(`JWT_SECRET=${Buffer.alloc(48, 7).toString('base64url')}\n`);
    expect(env).toContain(`ENCRYPTION_KEYS=k1:${Buffer.alloc(32, 7).toString('base64')}\n`);
    expect(env).toContain('APP_NAME=x\n');
    expect(made.admin).toEqual({
      email: 'admin@example.com',
      password: Buffer.alloc(18, 7).toString('base64url'),
    });
    expect(env).toContain(`ADMIN_PASSWORD=${made.admin!.password}\n`);
  });

  it('writes no secret and no administrator where the example asks for none (no accounts)', () => {
    const d = project(
      'NODE_ENV=development\nDATABASE_URL=postgresql://app:app@127.0.0.1:5432/app\n',
    );
    const made = prepareEnv(d, { random });
    expect(made.admin).toBeUndefined();
    expect(readFileSync(join(d, 'apps/api/.env'), 'utf8')).toBe(
      'NODE_ENV=development\nDATABASE_URL=postgresql://app:app@127.0.0.1:5432/app\n',
    );
  });

  it('writes the other values given, such as the database’s address', () => {
    const d = project('DATABASE_URL=postgresql://app:app@127.0.0.1:5432/app\nEMAIL_DRIVER=smtp\n');
    prepareEnv(d, { values: { DATABASE_URL: 'postgresql://me@db/acme', EMAIL_DRIVER: 'log' } });
    const env = readFileSync(join(d, 'apps/api/.env'), 'utf8');
    expect(env).toContain('DATABASE_URL=postgresql://me@db/acme\n');
    expect(env).toContain('EMAIL_DRIVER=log\n');
  });

  it('takes the administrator’s email given, and makes new secrets each time', () => {
    const a = project('JWT_SECRET=\nADMIN_EMAIL=admin@example.com\nADMIN_PASSWORD=\n');
    const b = project('JWT_SECRET=\nADMIN_EMAIL=admin@example.com\nADMIN_PASSWORD=\n');
    expect(prepareEnv(a, { adminEmail: 'me@acme.sa' }).admin?.email).toBe('me@acme.sa');
    prepareEnv(b);
    expect(readFileSync(join(a, 'apps/api/.env'), 'utf8')).toContain('ADMIN_EMAIL=me@acme.sa');
    expect(readFileSync(join(a, 'apps/api/.env'), 'utf8')).not.toBe(
      readFileSync(join(b, 'apps/api/.env'), 'utf8'),
    );
  });

  it('never overwrites an .env, and needs the example', () => {
    const d = project('JWT_SECRET=\n');
    writeFileSync(join(d, 'apps/api/.env'), 'mine');
    expect(() => prepareEnv(d)).toThrow(/already exists/);
    expect(readFileSync(join(d, 'apps/api/.env'), 'utf8')).toBe('mine');
    const empty = mkdtempSync(join(tmpdir(), 'create-env-'));
    dirs.push(empty);
    expect(() => prepareEnv(empty)).toThrow(CreateAppError);
  });

  it('works on the starter’s own example', () => {
    const d = project(readFileSync(join(STARTER, 'apps/api/.env.example'), 'utf8'));
    const made = prepareEnv(d);
    const env = readFileSync(join(d, 'apps/api/.env'), 'utf8');
    expect(env).toMatch(/^JWT_SECRET=.{32,}$/m);
    expect(env).toMatch(/^ENCRYPTION_KEYS=k1:[A-Za-z0-9+/]{43}=$/m);
    expect(made.admin?.email).toBe('admin@example.com');
    expect(made.admin?.password.length).toBeGreaterThanOrEqual(16);
  });
});

describe('nextSteps', () => {
  it('starts with db:setup and dev, for the apps the project has, skipping what is done', () => {
    expect(nextSteps({ dir: 'acme', apps: ['api', 'web', 'mobile', 'site'] })).toEqual([
      'cd acme',
      'pnpm install',
      expect.stringMatching(/^pnpm format +# the code laid out for the project's name$/),
      expect.stringMatching(/^pnpm db:setup +# PostgreSQL in the project \(no Docker\)/),
      expect.stringMatching(/^pnpm db:demo +# if you like: people and records in Arabic/),
      expect.stringMatching(/^pnpm dev +# API :3000\/docs, web :5173, site :5174$/),
      expect.stringMatching(/^pnpm dev:mobile +# Expo/),
    ]);
    expect(nextSteps({ dir: 'a', apps: ['api'], database: 'docker' })[3]).toMatch(
      /^pnpm db:setup +# Docker: PostgreSQL, Mailpit/,
    );
    expect(nextSteps({ dir: 'a', apps: ['api'], database: 'local' })[3]).toMatch(
      /^pnpm db:setup +# tables, first admin$/,
    );
    // Without accounts there is no administrator to make, and no one to make up.
    const bare = nextSteps({ dir: 'a', apps: ['api'], database: 'local', accounts: false });
    expect(bare[3]).toMatch(/^pnpm db:setup +# tables$/);
    expect(bare[4]).toMatch(/^pnpm dev /);
    // Installed, but Prettier did not run: the layout is still to do.
    expect(nextSteps({ dir: '.', apps: ['api'], installed: true })[0]).toMatch(/^pnpm format /);
    const done = nextSteps({
      dir: '.',
      apps: ['api'],
      installed: true,
      formatted: true,
      ready: true,
    });
    expect(done).toEqual([
      'pnpm db:demo  # if you like: people and records in Arabic to look at',
      'pnpm dev      # API :3000/docs',
    ]);
    expect(nextSteps({ dir: 'a', apps: ['api'], vendored: true })[1]).toMatch(/vendor\//);
  });
});

describe('the features kept', () => {
  const dirs: string[] = [];
  const tmp = () => {
    const d = mkdtempSync(join(tmpdir(), 'create-features-'));
    dirs.push(d);
    return d;
  };
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  /** Every text file of a project: where a left-out feature must leave no trace. */
  const texts = (root: string) =>
    [...files(root)].filter((f) => /\.(ts|tsx|json|md|ya?ml|prisma|example)$/.test(f));

  it('keeps every feature by default, its markers gone', () => {
    const target = createApp({
      targetDir: join(tmp(), 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
    });
    expect(existsSync(join(target, 'apps/api/src/modules/billing'))).toBe(true);
    expect(existsSync(join(target, 'apps/api/src/modules/cms'))).toBe(true);
    expect(existsSync(join(target, 'apps/api/src/modules/organizations'))).toBe(true);
    expect(existsSync(join(target, 'apps/api/src/modules/auth'))).toBe(true);
    for (const f of texts(target))
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/rawasi:(feature|end) [a-z]/);
    expect(readFileSync(join(target, 'apps/api/src/app.module.ts'), 'utf8')).toContain(
      'BillingModule,',
    );
  });

  it('keeps a route two features make together only with both, one either serves with either', () => {
    const routes = (features: FeatureName[]) => {
      const target = createApp({
        targetDir: join(tmp(), 'acme'),
        templateDir: STARTER,
        version: '1.0.0',
        apps: ['api'],
        features,
      });
      const text = readFileSync(join(target, 'apps/api/openapi.json'), 'utf8');
      return Object.keys((JSON.parse(text) as { paths: object }).paths);
    };
    const programs = '/api/v1/platform/connections';
    expect(routes(['accounts', 'organizations'])).not.toContain(programs);
    expect(routes(['accounts', 'connections'])).not.toContain(programs);
    expect(routes(['accounts', 'organizations', 'connections'])).toContain(programs);
    expect(routes(['accounts', 'cms', 'articles'])).toContain('/api/v1/ai/settings');
  });

  it('leaves out what it does not keep: its module, tables, screens, words and routes', () => {
    const target = createApp({
      targetDir: join(tmp(), 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      apps: ['api', 'web', 'mobile'],
      features: ['accounts'],
    });
    for (const path of [
      'apps/api/src/modules/billing',
      'apps/api/src/modules/cms',
      'apps/api/src/modules/organizations',
      'apps/api/src/modules/members',
      'apps/api/src/modules/places',
      'apps/api/prisma/places.ts',
      'apps/api/prisma/demo/organizations.ts',
      'apps/api/prisma/demo/places.ts',
      'apps/api/prisma/demo/site.ts',
      'apps/api/src/payments',
      'apps/web/src/features/cms',
      'apps/web/src/features/subscription',
      'apps/web/src/features/organization',
      'apps/mobile/src/app/account/subscription.tsx',
      'apps/mobile/src/app/members',
      'packages/shared/src/site.ts',
    ])
      expect(existsSync(join(target, path)), path).toBe(false);
    expect(
      readdirSync(join(target, 'apps/api/prisma/migrations')).filter((m) =>
        /cms|subscription|organization|membership|team|invitation|places/.test(m),
      ),
    ).toEqual([]);
    // The made-up people are the accounts': they stay.
    expect(existsSync(join(target, 'apps/api/prisma/demo/people.ts'))).toBe(true);
    expect(readPkg(join(target, 'package.json')).scripts).toHaveProperty(['db:demo']);
    const api = readPkg(join(target, 'apps/api/package.json'));
    for (const d of [
      '@rawasi/cms',
      '@rawasi/payments',
      '@rawasi/nest-subscriptions',
      '@rawasi/nest-organizations',
    ])
      expect(api.dependencies?.[d], d).toBeUndefined();
    expect(
      readPkg(join(target, 'apps/web/package.json')).dependencies?.['@rawasi/cms'],
    ).toBeUndefined();
    const paths = Object.keys(
      (
        JSON.parse(readFileSync(join(target, 'apps/api/openapi.json'), 'utf8')) as {
          paths: object;
        }
      ).paths,
    );
    expect(
      paths.filter((p) =>
        /\/(cms|site|subscriptions|organizations?|members|roles|teams|invitations|countries|regions|governorates|cities)(\/|$)/.test(
          p.replace('/platform/roles', ''),
        ),
      ),
    ).toEqual([]);
    expect(paths).toContain('/api/v1/platform/users');
    expect(paths).toContain('/api/v1/platform/roles');
    expect(readFileSync(join(target, 'packages/api-types/src/schema.d.ts'), 'utf8')).not.toContain(
      '/api/v1/cms',
    );
    for (const f of texts(target)) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/rawasi:(feature|end) [a-z]/);
      if (!f.endsWith('openapi.json'))
        expect(text, f).not.toMatch(
          /modules\/(billing|cms|organizations|members|places)\/|@rawasi\/(payments|cms|nest-organizations)'|features\/(cms|subscription|organization)\/|x-organization-id/,
        );
    }
    expect(readFileSync(join(target, 'packages/strings/src/ar.ts'), 'utf8')).not.toMatch(
      /^ {2}(cms|subscription|members|teams|organization|invitations): \{/m,
    );
  });

  it('keeps the structure only without accounts: open routes, no sign-in, no permissions', () => {
    const target = createApp({
      targetDir: join(tmp(), 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      apps: ['api', 'web', 'mobile'],
      features: [],
    });
    for (const path of [
      'apps/api/src/modules/auth',
      'apps/api/src/modules/platform',
      'apps/api/src/common/permissions.ts',
      'apps/api/prisma/demo',
      'apps/api/test/e2e/auth.e2e-spec.ts',
      'apps/web/src/features/auth',
      'apps/web/src/features/account',
      'apps/web/src/features/platform',
      'apps/web/e2e',
      'apps/mobile/src/app/sign-in.tsx',
      'apps/mobile/src/app/(tabs)/more.tsx',
      'apps/mobile/src/hooks/useSession.ts',
      'packages/api-client/src/session.ts',
    ])
      expect(existsSync(join(target, path)), path).toBe(false);
    // How it was made, for `rawasi add` to make the starter again that way.
    expect(
      (JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')) as { rawasi: unknown })
        .rawasi,
    ).toEqual({
      version: '1.0.0',
      apps: ['api', 'web', 'mobile'],
      features: [],
      engine: 'postgresql',
      database: 'embedded',
    });
    // The API keeps its pipeline: health, the document, jobs, emails; no table yet.
    expect(existsSync(join(target, 'apps/api/src/database/database.module.ts'))).toBe(true);
    expect(
      readdirSync(join(target, 'apps/api/prisma/migrations')).filter(
        (m) => m !== 'migration_lock.toml',
      ),
    ).toEqual([]);
    expect(readFileSync(join(target, 'apps/api/prisma/schema.prisma'), 'utf8')).not.toMatch(
      /^model /m,
    );
    const api = readPkg(join(target, 'apps/api/package.json'));
    for (const d of ['@rawasi/nest-auth', '@rawasi/server', 'jose', 'qrcode'])
      expect(api.dependencies?.[d], d).toBeUndefined();
    expect(api.dependencies?.['@rawasi/nest-common']).toBeDefined();
    // Nor anyone to make up: `pnpm db:demo` is the accounts'.
    expect(api.devDependencies?.['@rawasi/seed']).toBeUndefined();
    expect(api.scripts).not.toHaveProperty(['db:demo']);
    expect(api.scripts).toHaveProperty(['db:seed']);
    expect(readPkg(join(target, 'package.json')).scripts).not.toHaveProperty(['db:demo']);
    const document = JSON.parse(readFileSync(join(target, 'apps/api/openapi.json'), 'utf8')) as {
      paths: object;
      components: { schemas: object };
    };
    expect(Object.keys(document.paths)).toEqual(['/api/v1/health', '/api/v1/health/ready']);
    expect(document.components.schemas).toEqual({});
    expect(readFileSync(join(target, 'packages/api-types/src/schema.d.ts'), 'utf8')).toContain(
      'schemas: never;',
    );
    // No secret to make, no administrator to seed, no browser journey to run.
    const example = readFileSync(join(target, 'apps/api/.env.example'), 'utf8');
    expect(example).not.toMatch(/^(JWT_SECRET|ENCRYPTION_KEYS|ADMIN_PASSWORD|SIGN_UP)=/m);
    expect(readFileSync(join(target, '.github/workflows/ci.yml'), 'utf8')).not.toContain('web-e2e');
    for (const f of texts(target)) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/rawasi:(feature|end) [a-z]/);
      expect(text, f).not.toMatch(
        /@rawasi\/nest-auth'|features\/auth\/|modules\/auth\/|hooks\/useSession'|createSession\(|x-organization-id/,
      );
    }
    expect(readFileSync(join(target, 'packages/strings/src/ar.ts'), 'utf8')).not.toMatch(
      /^ {2}(auth|forgot|signUp|account|users|roles|staffRoles): \{/m,
    );
  });

  it('keeps organizations while subscriptions are kept: they are an organization’s', () => {
    expect(() =>
      createApp({
        targetDir: join(tmp(), 'acme'),
        templateDir: STARTER,
        apps: ['api', 'web'],
        features: ['billing'],
      }),
    ).toThrow(/billing needs organizations/);
    expect(missingNeeds(['billing'])).toEqual([{ feature: 'billing', needs: 'organizations' }]);
    expect(missingNeeds(['accounts', 'organizations', 'billing'])).toEqual([]);
  });

  it('keeps accounts while organizations or the site’s content are kept: people sign in to them', () => {
    expect(() =>
      createApp({
        targetDir: join(tmp(), 'acme'),
        templateDir: STARTER,
        apps: ['api', 'web'],
        features: ['cms'],
      }),
    ).toThrow(/cms needs accounts/);
    expect(missingNeeds(['organizations', 'cms'])).toEqual([
      { feature: 'organizations', needs: 'accounts' },
      { feature: 'cms', needs: 'accounts' },
    ]);
  });

  it('keeps the CMS while the public site is there', () => {
    expect(() =>
      createApp({
        targetDir: join(tmp(), 'acme'),
        templateDir: STARTER,
        features: ['accounts', 'organizations', 'billing'],
      }),
    ).toThrow(/public site/);
  });

  it('reads all, none, or names separated by commas, in the starter’s order', () => {
    expect(parseFeatures('all')).toEqual([
      'accounts',
      'organizations',
      'billing',
      'cms',
      'marketing',
      'follow-ups',
      'approvals',
      'payment-links',
      'webhooks',
      'places',
      'audit',
      'attachments',
      'spreadsheets',
      'invoicing',
      'notifications',
      'assistant',
      'visitor-chat',
      'articles',
      'whatsapp',
      'connections',
    ]);
    expect(parseFeatures(' cms , billing,organizations,accounts ')).toEqual([
      'accounts',
      'organizations',
      'billing',
      'cms',
    ]);
    expect(parseFeatures('accounts')).toEqual(['accounts']);
    expect(() => parseFeatures('organizations')).toThrow(/organizations needs accounts/);
    expect(() => parseFeatures('accounts,marketing')).toThrow(/marketing needs cms/);
    expect(() => parseFeatures('accounts,visitor-chat')).toThrow(/visitor-chat needs cms/);
    expect(() => parseFeatures('accounts,articles')).toThrow(/articles needs cms/);
    expect(parseFeatures('none')).toEqual([]);
    expect(() => parseFeatures('none,cms')).toThrow(/alone/);
    expect(() => parseFeatures('shop')).toThrow(/not a feature/);
    expect(() => parseFeatures(',')).toThrow(/--features/);
  });
});

describe('where the database runs', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  /** A project made with these options: its root manifest, its API's .env.example, its folder. */
  const make = (o: Partial<Parameters<typeof createApp>[0]>) => {
    const d = mkdtempSync(join(tmpdir(), 'create-db-'));
    dirs.push(d);
    const target = createApp({
      targetDir: join(d, 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      ...o,
    });
    const pkg = readPkg(join(target, 'package.json')) as ReturnType<typeof readPkg> & {
      pnpm: { ignoredBuiltDependencies: string[] };
    };
    const example = readFileSync(join(target, 'apps/api/.env.example'), 'utf8');
    const line = (key: string) => new RegExp(`^${key}=(.*)$`, 'm').exec(example)?.[1];
    return { pkg, scripts: pkg.scripts!, line, target };
  };
  const together =
    'pnpm --parallel --filter ./apps/api --filter ./apps/web --filter ./apps/site dev';

  it('by default in the project: its own PostgreSQL, started by db:setup, db:start and dev', () => {
    const { pkg, scripts, line, target } = make({});
    expect(scripts['db:setup']).toBe('node scripts/setup.mjs --embedded');
    expect(scripts['db:start']).toBe('rawasi db start');
    expect(scripts['db:stop']).toBe('rawasi db stop');
    expect(scripts.dev).toBe(`rawasi db start && ${together}`);
    expect(Object.keys(scripts).slice(0, 4)).toEqual(['db:setup', 'db:start', 'db:stop', 'dev']);
    expect(pkg.devDependencies?.['embedded-postgres']).toMatch(/^16\./);
    expect(pkg.pnpm.ignoredBuiltDependencies).toContain('@embedded-postgres/darwin-arm64');
    expect(line('DATABASE_URL')).toBe('postgresql://app:app@127.0.0.1:54329/app');
    // No mail catcher without Docker: emails and codes print in the API's terminal.
    expect(line('EMAIL_DRIVER')).toBe('console');
    expect(existsSync(join(target, 'docker-compose.yml'))).toBe(false);
  });

  it('on the port given, when something holds the starter’s', () => {
    expect(make({ ports: { embedded: 54331 } }).line('DATABASE_URL')).toBe(
      'postgresql://app:app@127.0.0.1:54331/app',
    );
  });

  it('with Docker, db:setup, db:start and dev start the containers, emails go to Mailpit', () => {
    const { pkg, scripts, line, target } = make({ database: 'docker' });
    expect(scripts['db:setup']).toBe('node scripts/setup.mjs --docker');
    expect(scripts['db:start']).toBe('docker compose up -d --wait');
    expect(scripts['db:stop']).toBe('docker compose stop');
    expect(scripts.dev).toBe(`docker compose up -d --wait && ${together}`);
    expect(pkg.devDependencies?.['embedded-postgres']).toBeUndefined();
    expect(pkg.pnpm.ignoredBuiltDependencies.some((d) => d.startsWith('@embedded-postgres/'))).toBe(
      false,
    );
    expect(line('DATABASE_URL')).toBe('postgresql://app:app@127.0.0.1:5432/app');
    expect(line('EMAIL_DRIVER')).toBe('smtp');
    expect(line('SMTP_PORT')).toBe('1025');
    expect(readFileSync(join(target, 'docker-compose.yml'), 'utf8')).toContain(
      "ports: ['127.0.0.1:5432:5432']",
    );
  });

  it('with Docker on other ports: the containers’ and the settings’ agree', () => {
    const { line, target } = make({
      database: 'docker',
      ports: { postgres: 5433, smtp: 1026, mailpit: 8026 },
    });
    const compose = readFileSync(join(target, 'docker-compose.yml'), 'utf8');
    expect(compose).toContain("ports: ['127.0.0.1:5433:5432']");
    expect(compose).toContain("ports: ['127.0.0.1:1026:1025', '127.0.0.1:8026:8025']");
    expect(line('DATABASE_URL')).toBe('postgresql://app:app@127.0.0.1:5433/app');
    expect(line('SMTP_PORT')).toBe('1026');
  });

  it('with its own PostgreSQL, nothing of Docker or the embedded one; dev runs only the apps kept', () => {
    const { pkg, scripts, line, target } = make({ database: 'local', apps: ['api', 'mobile'] });
    expect(scripts['db:setup']).toBe('node scripts/setup.mjs');
    expect(scripts.dev).toBe('pnpm --parallel --filter ./apps/api dev');
    expect(scripts['db:start']).toBeUndefined();
    expect(pkg.devDependencies?.['embedded-postgres']).toBeUndefined();
    expect(line('DATABASE_URL')).toBe('postgresql://postgres:postgres@localhost:5432/acme');
    expect(existsSync(join(target, 'docker-compose.yml'))).toBe(false);
  });

  it('ships the setup script the scripts name', () => {
    const { target } = make({});
    const setup = readFileSync(join(target, 'scripts/setup.mjs'), 'utf8');
    expect(setup).toContain("'db:deploy'");
    expect(setup).toContain("['exec', 'rawasi', 'db', 'start']");
  });
});

describe('which database', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const make = (o: Partial<Parameters<typeof createApp>[0]> = {}) => {
    const d = mkdtempSync(join(tmpdir(), 'create-engine-'));
    dirs.push(d);
    const target = createApp({
      targetDir: join(d, 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      ...o,
    });
    const read = (f: string) => readFileSync(join(target, f), 'utf8');
    return { target, read };
  };
  /** Every text file of a project made for this database. */
  const texts = (root: string) => [...files(root)].filter((f) => !/\.(png|jpg|ico)$/.test(f));
  const INFRA = [
    'docker-compose.yml',
    'deploy/compose.yml',
    'deploy/.env.example',
    '.github/workflows/ci.yml',
    'apps/api/.env.example',
    'scripts/setup.mjs',
    'README.md',
    'CLAUDE.md',
    '.gitignore',
    '.dockerignore',
  ];

  it('is PostgreSQL by default, with nothing of another in the project', () => {
    const { target, read } = make({ database: 'docker' });
    expect(read('apps/api/prisma/schema.prisma')).toMatch(/provider = "postgresql"/);
    expect(existsSync(join(target, 'apps/api/prisma/mysql'))).toBe(false);
    // setup.mjs reads the port from the address, whichever its database is.
    for (const f of INFRA.filter((i) => i !== 'scripts/setup.mjs'))
      expect(read(f), f).not.toMatch(/mysql|mariadb/i);
    for (const f of texts(target))
      expect(readFileSync(f, 'utf8'), f).not.toContain('rawasi:engine');
    expect(readPkg(join(target, 'package.json'))).toMatchObject({
      rawasi: { engine: 'postgresql', database: 'docker' },
    });
  });

  it.each([
    { engine: 'mysql', image: 'mysql:8.4', password: 'MYSQL_ROOT_PASSWORD: app' },
    { engine: 'mariadb', image: 'mariadb:11.8', password: 'MARIADB_ROOT_PASSWORD: app' },
  ] as const)('on $engine: its tables, and its server wherever the project runs', (o) => {
    const { target, read } = make({ engine: o.engine });
    // The API's schema and every migration are MySQL's (MariaDB runs the same), in the usual place.
    expect(read('apps/api/prisma/schema.prisma')).toMatch(/provider = "mysql"/);
    expect(read('apps/api/prisma/migrations/migration_lock.toml')).toContain('provider = "mysql"');
    expect(existsSync(join(target, 'apps/api/prisma/mysql'))).toBe(false);
    const migrations = readdirSync(join(target, 'apps/api/prisma/migrations')).filter((d) =>
      /^\d/.test(d),
    );
    expect(migrations.length).toBeGreaterThan(20);
    for (const m of migrations)
      expect(read(`apps/api/prisma/migrations/${m}/migration.sql`), m).not.toMatch(
        /^(CREATE|ALTER) TABLE "/m,
      );

    // In Docker while developing (PostgreSQL alone comes inside a project)…
    const pkg = readPkg(join(target, 'package.json'));
    expect(pkg).toMatchObject({ rawasi: { engine: o.engine, database: 'docker' } });
    expect(pkg.scripts!['db:setup']).toBe('node scripts/setup.mjs --docker');
    expect(pkg.devDependencies?.['embedded-postgres']).toBeUndefined();
    const compose = read('docker-compose.yml');
    expect(compose).toContain(
      `services:\n  ${o.engine}:\n    image: ${o.image}\n    # A transaction that waited`,
    );
    expect(compose).toContain("\n    command: ['--transaction-isolation=READ-COMMITTED']\n");
    expect(compose).toContain(`\n      ${o.password}\n`);
    expect(compose).toContain("\n    ports: ['127.0.0.1:3306:3306']\n");
    expect(compose).toMatch(new RegExp(`\\nvolumes:\\n  ${o.engine}data:\\n$`));
    expect(read('apps/api/.env.example')).toMatch(
      /^DATABASE_URL=mysql:\/\/root:app@127\.0\.0\.1:3306\/app$/m,
    );
    // …the same server in production and in CI.
    const deploy = read('deploy/compose.yml');
    expect(deploy).toContain(
      `    DATABASE_URL: mysql://app:\${DATABASE_PASSWORD:?run pnpm prod:init}@${o.engine}:3306/app\n`,
    );
    expect(deploy).toContain(`\n  ${o.engine}:\n    image: ${o.image}\n`);
    expect(deploy).toContain(`\n      ${o.engine}: { condition: service_healthy }\n`);
    expect(deploy).toMatch(new RegExp(`\\nvolumes:\\n  ${o.engine}:\\n  redis:\\n`));
    const ci = read('.github/workflows/ci.yml');
    expect(ci.split(`\n      ${o.engine}:\n        image: ${o.image}\n`)).toHaveLength(3);
    expect(ci).toContain('DATABASE_URL: mysql://root:app@127.0.0.1:3306/app_test');

    // Nothing of the others is left, nor a marker.
    for (const f of INFRA) expect(read(f), f).not.toMatch(/postgres/i);
    const other = o.engine === 'mysql' ? /mariadb/i : /mysql:8|MYSQL_/;
    for (const f of ['docker-compose.yml', 'deploy/compose.yml', '.github/workflows/ci.yml'])
      expect(read(f), f).not.toMatch(other);
    for (const f of texts(target))
      expect(readFileSync(f, 'utf8'), f).not.toContain('rawasi:engine');
  });

  it('keeps every feature’s migrations and no other’s, as on PostgreSQL', () => {
    const names = (engine: Engine, features: FeatureName[]) =>
      readdirSync(
        join(make({ engine, features, apps: ['api'] }).target, 'apps/api/prisma/migrations'),
      ).filter((d) => /^\d/.test(d));
    const all = names('mysql', [...FEATURE_NAMES]);
    const accounts = names('mysql', ['accounts']);
    expect(accounts.length).toBeLessThan(all.length);
    expect(names('postgresql', ['accounts'])).toEqual(expect.arrayContaining(accounts));
    // Without accounts there are no tables at all.
    expect(names('mysql', [])).toEqual([]);
  });

  it('on the port given, and at the address of a server of its own', () => {
    const docker = make({ engine: 'mariadb', ports: { mysql: 3307 } });
    expect(docker.read('docker-compose.yml')).toContain("ports: ['127.0.0.1:3307:3306']");
    expect(docker.read('apps/api/.env.example')).toMatch(
      /^DATABASE_URL=mysql:\/\/root:app@127\.0\.0\.1:3307\/app$/m,
    );
    const local = make({ engine: 'mysql', database: 'local' });
    expect(local.read('apps/api/.env.example')).toMatch(
      /^DATABASE_URL=mysql:\/\/root:root@localhost:3306\/acme$/m,
    );
    expect(existsSync(join(local.target, 'docker-compose.yml'))).toBe(false);
    expect(readPkg(join(local.target, 'package.json')).scripts!['db:setup']).toBe(
      'node scripts/setup.mjs',
    );
  });

  it('refuses one it does not know, and one inside the project but PostgreSQL', () => {
    expect(() => make({ engine: 'mongodb' as Engine })).toThrow(/mongodb.*postgresql, mysql/s);
    expect(() => make({ engine: 'mysql', database: 'embedded' })).toThrow(/docker or local/);
  });

  it('reads the name typed', () => {
    expect(parseEngine(' MySQL ')).toBe('mysql');
    expect(parseEngine('postgres')).toBe('postgresql');
    expect(() => parseEngine('sqlite')).toThrow(/choose from postgresql, mysql, mariadb/);
  });

  it('settles a file’s blocks: commented out in the starter where # is a comment', () => {
    const yaml = [
      'services:',
      '  # rawasi:engine postgresql',
      '  postgres:',
      '    # its port',
      '  # rawasi:engine-end postgresql',
      '  # rawasi:engine mysql|mariadb',
      '  # mysql:',
      '  #   # its port',
      '  # rawasi:engine-end mysql|mariadb',
      '',
    ].join('\n');
    expect(settleEngine(yaml, 'postgresql', 'compose.yml')).toBe(
      'services:\n  postgres:\n    # its port\n',
    );
    for (const engine of ['mysql', 'mariadb'] as const)
      expect(settleEngine(yaml, engine, 'compose.yml')).toBe(
        'services:\n  mysql:\n    # its port\n',
      );
    const readme =
      '<!-- rawasi:engine mysql -->\n\n# A title\n\n<!-- rawasi:engine-end mysql -->\n';
    expect(settleEngine(readme, 'mysql', 'README.md')).toBe('\n# A title\n\n');
    expect(settleEngine(readme, 'mariadb', 'README.md')).toBe('');
    expect(() => settleEngine('# rawasi:engine oracle\n', 'mysql')).toThrow(
      /oracle is not an engine/,
    );
    expect(() => settleEngine('# rawasi:engine mysql\nx', 'mysql')).toThrow(/never ends/);
  });

  it('says each one’s name in what comes next', () => {
    for (const [engine, label] of [
      ['mysql', 'MySQL'],
      ['mariadb', 'MariaDB'],
    ] as const)
      expect(nextSteps({ dir: 'a', apps: ['api'], engine })[3]).toMatch(
        new RegExp(`^pnpm db:setup +# Docker: ${label}, Mailpit`),
      );
    expect(ENGINE_NAMES).toEqual(['postgresql', 'mysql', 'mariadb']);
  });
});

describe('this computer', () => {
  it('runs Node 22.12 or newer', () => {
    expect(nodeAtLeast('22.12.0')).toBe(true);
    expect(nodeAtLeast('v24.1.0')).toBe(true);
    expect(nodeAtLeast('23.0.0')).toBe(true);
    expect(nodeAtLeast('22.11.9')).toBe(false);
    expect(nodeAtLeast('20.19.0')).toBe(false);
  });

  it('finds a free port, past one something holds', async () => {
    const server = createServer();
    await new Promise<void>((done) => server.listen(0, '0.0.0.0', done));
    const { port } = server.address() as AddressInfo;
    try {
      expect(await portFree(port)).toBe(false);
      const next = await freePort(port, port + 20);
      expect(next).toBeGreaterThan(port);
      expect(await portFree(next!)).toBe(true);
    } finally {
      await new Promise((done) => server.close(done));
    }
    expect(await freePort(port, port)).toBe(port);
  });
});

describe('database addresses', () => {
  it('takes postgresql:// addresses with a host and a database', () => {
    expect(isDatabaseUrl('postgresql://app:app@127.0.0.1:5432/app')).toBe(true);
    expect(isDatabaseUrl(' postgres://u@db.example.com/x ')).toBe(true);
    expect(isDatabaseUrl('postgresql://localhost:5432/')).toBe(false);
    expect(isDatabaseUrl('mysql://u@h/x')).toBe(false);
    expect(isDatabaseUrl('localhost:5432')).toBe(false);
  });

  it('takes mysql:// ones for MySQL and MariaDB, and tells which database one is of', () => {
    for (const engine of ['mysql', 'mariadb'] as const) {
      expect(isDatabaseUrl('mysql://root:root@localhost:3306/acme', engine)).toBe(true);
      expect(isDatabaseUrl('mysql://root:root@localhost:3306/', engine)).toBe(false);
      expect(isDatabaseUrl('postgresql://u@h/x', engine)).toBe(false);
    }
    expect(engineOf('postgres://u@h/x')).toBe('postgresql');
    expect(engineOf('mysql://u@h/x')).toBe('mysql');
    expect(engineOf('mongodb://h/x')).toBeUndefined();
    expect(engineOf('acme')).toBeUndefined();
  });

  it('names a local database after the project', () => {
    expect(defaultDatabaseUrl('acme')).toBe('postgresql://postgres:postgres@localhost:5432/acme');
    expect(defaultDatabaseUrl('@acme/rent-app.2')).toMatch(/\/rent_app_2$/);
    expect(defaultDatabaseUrl('acme', 'mysql')).toBe('mysql://root:root@localhost:3306/acme');
  });
});

describe('the production stack (deploy/)', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const make = (apps?: AppName[]) => {
    const d = mkdtempSync(join(tmpdir(), 'create-deploy-'));
    dirs.push(d);
    return createApp({ targetDir: join(d, 'acme'), templateDir: STARTER, version: '1.0.0', apps });
  };
  const read = (target: string, f: string) => readFileSync(join(target, 'deploy', f), 'utf8');

  it('keeps every app’s service, domain and route, without the markers', () => {
    const target = make();
    const compose = read(target, 'compose.yml');
    for (const s of ['postgres:', 'migrate:', 'seed:', 'api:', 'web:', 'site:', 'caddy:'])
      expect(compose, s).toContain(`\n  ${s}`);
    expect(read(target, 'Caddyfile')).toContain('{$SITE_DOMAIN} {');
    expect(read(target, '.env.example')).toMatch(/^SITE_DOMAIN=/m);
    for (const f of readdirSync(join(target, 'deploy')))
      expect(read(target, f), f).not.toContain('rawasi:');
    expect(existsSync(join(target, 'apps/web/Dockerfile'))).toBe(true);
    expect(readPkg(join(target, 'package.json')).scripts!['prod:up']).toContain(
      'deploy/compose.yml',
    );
  });

  it('leaves out what an app not chosen would serve', () => {
    const target = make(['api']);
    const compose = read(target, 'compose.yml');
    expect(compose).not.toContain('apps/web/Dockerfile');
    expect(compose).not.toContain('apps/site/Dockerfile');
    expect(compose).not.toContain('SITE_DOMAIN');
    expect(compose).not.toMatch(/web: \{ condition/);
    expect(read(target, 'Caddyfile')).not.toContain('SITE_DOMAIN');
    expect(read(target, '.env.example')).not.toMatch(/SITE_DOMAIN|APP_PATH/);
    // Nothing to share a domain with: the file that says how goes too.
    expect(existsSync(join(target, 'deploy/Caddyfile.one-domain'))).toBe(false);
    expect(compose).toContain('\n  api:');
  });

  it('gives the site and the app a domain each, or puts the app at /admin on the site’s', () => {
    const target = make();
    const env = join(target, 'deploy/.env');
    const init = (...domains: [string, string]) => {
      rmSync(env, { force: true });
      const [domain, siteDomain] = domains;
      const said = execFileSync(
        'node',
        ['scripts/prod.mjs', '--domain', domain, '--site-domain', siteDomain]
          .concat(['--email', 'ops@acme.sa', '--admin-email', 'ops@acme.sa'])
          .concat(['--resend-key', 're_test', '--email-from', 'Acme <no-reply@acme.sa>']),
        { cwd: target, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      );
      return { said, env: readFileSync(env, 'utf8') };
    };
    const two = init('app.acme.sa', 'acme.sa');
    expect(two.env).toMatch(/^APP_DOMAIN=app\.acme\.sa$/m);
    expect(two.env).toMatch(/^APP_PATH=$/m);
    expect(two.said).toContain('Point app.acme.sa and acme.sa at this server');
    const one = init('acme.sa', 'acme.sa');
    expect(one.env).toMatch(/^SITE_DOMAIN=acme\.sa$/m);
    expect(one.env).toMatch(/^APP_PATH=\/admin$/m);
    expect(one.said).toContain('https://acme.sa/admin');
    expect(one.said).toContain('Point acme.sa at this server');
    // The stack reads that one word: where the app is built for, its links, and Caddy's file.
    const compose = read(target, 'compose.yml');
    expect(compose).toContain("VITE_BASE: '${APP_PATH:-}/'");
    expect(compose).toContain('./Caddyfile${APP_PATH:+.one-domain}:/etc/caddy/Caddyfile:ro');
    expect(read(target, 'Caddyfile.one-domain')).toContain('handle_path {$APP_PATH}/* {');
  });

  it.each([
    ['postgresql', 'postgres:16-alpine', 'pg_dump'],
    ['mysql', 'mysql:8.4', 'mysqldump --set-gtid-purged'],
    ['mariadb', 'mariadb:11.8', 'mariadb-dump'],
  ] as const)('backs %s up with the tools of its own image', (engine, image, dump) => {
    const d = mkdtempSync(join(tmpdir(), 'create-backup-'));
    dirs.push(d);
    const target = createApp({
      targetDir: join(d, 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      engine,
    });
    const dockerfile = read(target, 'backup.Dockerfile');
    expect(dockerfile.match(/^FROM .*/gm)).toEqual([`FROM ${image}`]);
    expect(read(target, 'compose.yml')).toContain(`image: ${image}`);
    const script = read(target, 'backup.sh');
    expect(script).toContain(dump);
    // One database's commands, and a script the shell reads.
    expect(script.match(/^db_dump\(\)/gm)).toHaveLength(1);
    execFileSync('sh', ['-n', join(target, 'deploy/backup.sh')]);
    const { scripts } = readPkg(join(target, 'package.json'));
    expect(scripts!['prod:backup']).toContain('exec backup backup now');
    expect(existsSync(join(target, 'scripts/restore.mjs'))).toBe(true);
    // The name is checked before anything else is touched.
    writeFileSync(join(target, 'deploy/.env'), '');
    expect(() =>
      execFileSync('node', ['scripts/restore.mjs', '../x', '--yes'], {
        cwd: target,
        stdio: 'pipe',
      }),
    ).toThrow(/is not a backup/);
  });

  it('starts without an email provider: none, until it is set in the admin', () => {
    const target = make();
    const args = ['--domain', 'app.acme.sa', '--site-domain', 'acme.sa', '--email', 'ops@acme.sa'];
    execFileSync('node', ['scripts/prod.mjs', ...args], {
      cwd: target,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    expect(read(target, '.env')).toMatch(/^EMAIL_DRIVER=none$/m);
    // What the backups' copy off the server is encrypted with.
    expect(read(target, '.env')).toMatch(/^BACKUP_PASSWORD=[\w-]{43}$/m);
  });
});

describe('settleApps', () => {
  const text = ['a', '# rawasi:app site', 'b', '# rawasi:app-end site', '', '', '', 'c'].join('\n');

  it('keeps a block for an app the project has, drops it otherwise, markers gone', () => {
    expect(settleApps(text, ['api', 'site'])).toBe('a\nb\n\nc');
    expect(settleApps(text, ['api'])).toBe('a\n\nc');
  });

  it('refuses blocks that do not close, nest or name no app', () => {
    expect(() => settleApps('# rawasi:app site\nx', ['api'])).toThrow(/never ends/);
    expect(() => settleApps('# rawasi:app site\n# rawasi:app web\n', ['api'])).toThrow(/inside/);
    expect(() => settleApps('# rawasi:app desktop\n# rawasi:app-end desktop', ['api'])).toThrow(
      /not an app/,
    );
    expect(() => settleApps('# rawasi:app-end site', ['api'])).toThrow(/without its start/);
  });
});

describe('what features share', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const make = (features: FeatureName[]) => {
    const d = mkdtempSync(join(tmpdir(), 'create-shared-'));
    dirs.push(d);
    // The public site shows the CMS's content: it goes with it.
    return createApp({
      targetDir: join(d, 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      features,
      apps: ['api', 'web', 'mobile'],
    });
  };
  const apiDeps = (target: string) =>
    Object.keys(readPkg(join(target, 'apps/api/package.json')).dependencies ?? {});

  it('keeps the storage and its packages for attachments without the CMS', () => {
    const target = make(['accounts', 'attachments']);
    expect(existsSync(join(target, 'apps/api/src/modules/cms'))).toBe(false);
    expect(existsSync(join(target, 'apps/api/src/storage/storage-driver.ts'))).toBe(true);
    expect(apiDeps(target)).toEqual(
      expect.arrayContaining(['@rawasi/storage', '@aws-sdk/client-s3']),
    );
    expect(apiDeps(target)).not.toContain('@rawasi/cms');
    // Without organizations, its table has no organization column: the migration's block went.
    const [migration] = readdirSync(join(target, 'apps/api/prisma/migrations')).filter((m) =>
      m.endsWith('_attachments'),
    );
    const sql = readFileSync(
      join(target, 'apps/api/prisma/migrations', migration!, 'migration.sql'),
      'utf8',
    );
    expect(sql).toContain('CREATE TABLE "attachments"');
    expect(sql).not.toMatch(/organization_id|rawasi:/);
  });

  it('drops them when neither keeps them', () => {
    const target = make(['accounts']);
    expect(existsSync(join(target, 'apps/api/src/storage'))).toBe(false);
    expect(apiDeps(target)).not.toContain('@rawasi/storage');
    expect(existsSync(join(target, 'apps/web/src/components/Attachments.tsx'))).toBe(false);
  });
});
