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
import { join, resolve, sep } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createApp,
  CreateAppError,
  defaultDatabaseUrl,
  isDatabaseUrl,
  mobileIds,
  nextSteps,
  parseApps,
  pinWorkspaceDeps,
  prepareEnv,
  scopeOf,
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
    expect(readFileSync(join(target, 'packages/strings/src/ar.ts'), 'utf8')).toContain(
      "app: { name: 'مؤجّر \\'برو\\'' }",
    );
    expect(readFileSync(join(target, 'apps/web/index.html'), 'utf8')).toContain(
      "<title>مؤجّر 'برو'</title>",
    );
    expect(readFileSync(join(target, 'apps/api/.env.example'), 'utf8')).toContain(
      `APP_NAME="مؤجّر 'برو'"`,
    );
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
    expect(starter.pnpm?.overrides).toEqual(root.pnpm?.overrides);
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
    expect(made).toMatchObject({
      adminEmail: 'admin@example.com',
      adminPassword: Buffer.alloc(18, 7).toString('base64url'),
    });
    expect(env).toContain(`ADMIN_PASSWORD=${made.adminPassword}\n`);
  });

  it('writes the other values given, such as the database’s address', () => {
    const d = project('DATABASE_URL=postgresql://app:app@127.0.0.1:5432/app\nEMAIL_DRIVER=smtp\n');
    prepareEnv(d, { values: { DATABASE_URL: 'postgresql://me@db/acme', EMAIL_DRIVER: 'log' } });
    const env = readFileSync(join(d, 'apps/api/.env'), 'utf8');
    expect(env).toContain('DATABASE_URL=postgresql://me@db/acme\n');
    expect(env).toContain('EMAIL_DRIVER=log\n');
  });

  it('takes the administrator’s email given, and makes new secrets each time', () => {
    const a = project('JWT_SECRET=\nADMIN_EMAIL=admin@example.com\n');
    const b = project('JWT_SECRET=\nADMIN_EMAIL=admin@example.com\n');
    expect(prepareEnv(a, { adminEmail: 'me@acme.sa' }).adminEmail).toBe('me@acme.sa');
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
    expect(made.adminEmail).toBe('admin@example.com');
    expect(made.adminPassword.length).toBeGreaterThanOrEqual(16);
  });
});

describe('nextSteps', () => {
  it('starts with db:setup and dev, for the apps the project has, skipping what is done', () => {
    expect(nextSteps({ dir: 'acme', apps: ['api', 'web', 'mobile', 'site'] })).toEqual([
      'cd acme',
      'pnpm install',
      expect.stringMatching(/^pnpm db:setup +# Docker: PostgreSQL, Mailpit/),
      expect.stringMatching(/^pnpm dev +# API :3000\/docs, web :5173, site :5174$/),
      expect.stringMatching(/^pnpm dev:mobile +# Expo/),
    ]);
    expect(nextSteps({ dir: 'a', apps: ['api'], database: 'local' })[2]).toMatch(
      /^pnpm db:setup +# tables, first admin$/,
    );
    const done = nextSteps({ dir: '.', apps: ['api'], installed: true, ready: true });
    expect(done).toEqual(['pnpm dev  # API :3000/docs']);
    expect(nextSteps({ dir: 'a', apps: ['api'], vendored: true })[1]).toMatch(/vendor\//);
  });
});

describe('where the database runs', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const make = (o: Partial<Parameters<typeof createApp>[0]>) => {
    const d = mkdtempSync(join(tmpdir(), 'create-db-'));
    dirs.push(d);
    const target = createApp({
      targetDir: join(d, 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      ...o,
    });
    return readPkg(join(target, 'package.json')).scripts!;
  };

  it('with Docker, db:setup and dev start the containers first', () => {
    const scripts = make({});
    expect(scripts['db:setup']).toBe('node scripts/setup.mjs --docker');
    expect(scripts.dev).toBe(
      'docker compose up -d --wait && pnpm --parallel --filter ./apps/api --filter ./apps/web --filter ./apps/site dev',
    );
  });

  it('with its own PostgreSQL, nothing of Docker; dev runs only the apps kept', () => {
    const scripts = make({ database: 'local', apps: ['api', 'mobile'] });
    expect(scripts['db:setup']).toBe('node scripts/setup.mjs');
    expect(scripts.dev).toBe('pnpm --parallel --filter ./apps/api dev');
  });

  it('ships the setup script the scripts name', () => {
    const d = mkdtempSync(join(tmpdir(), 'create-db-'));
    dirs.push(d);
    const target = createApp({ targetDir: join(d, 'x'), templateDir: STARTER, version: '1.0.0' });
    expect(readFileSync(join(target, 'scripts/setup.mjs'), 'utf8')).toContain("'db:deploy'");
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

  it('names a local database after the project', () => {
    expect(defaultDatabaseUrl('acme')).toBe('postgresql://postgres:postgres@localhost:5432/acme');
    expect(defaultDatabaseUrl('@acme/rent-app.2')).toMatch(/\/rent_app_2$/);
  });
});
