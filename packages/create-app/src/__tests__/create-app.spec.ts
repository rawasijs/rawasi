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
import { createApp, CreateAppError, mobileIds, pinWorkspaceDeps, scopeOf, skipped } from '../index';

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
    expect(existsSync(join(target, 'apps/api/src/modules/users/users.service.ts'))).toBe(true);
    expect(existsSync(join(target, 'apps/api/prisma/migrations/migration_lock.toml'))).toBe(true);
    expect(existsSync(join(target, 'apps/api/openapi.json'))).toBe(true);
    expect(existsSync(join(target, 'packages/api-types/src/schema.d.ts'))).toBe(true);
    expect(existsSync(join(target, 'apps/web/src/features/users/UsersPage.tsx'))).toBe(true);
    expect(existsSync(join(target, 'apps/mobile/src/app/(tabs)/users.tsx'))).toBe(true);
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
