import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../index';

/**
 * A project made without every feature the starter can leave out (and without the public site,
 * which needs the CMS) must still compile, pass its linters, keep Prettier's format, and its types
 * must be the API's document's. Its packages come from the starter's installed ones (the scope
 * stays `@starter`, so the project's own resolve to its folders). With CREATE_TEST_DATABASE_URL
 * (an empty database), the API also checks its cut openapi.json against its code.
 */
const STARTER = resolve(__dirname, '../../../../templates/monorepo');
const PLATFORM = resolve(STARTER, '../..');
const DB = process.env.CREATE_TEST_DATABASE_URL;
const MEMBERS = [
  'packages/api-types',
  'packages/api-client',
  'packages/shared',
  'packages/strings',
  'packages/tokens',
  'apps/web',
  'apps/mobile',
];
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

describe('a project without the features it may leave out', () => {
  let root: string;
  let project: string;

  /** A member's node_modules: the starter's packages, the project's own linked to its folders. */
  const linkModules = (member: string) => {
    const from = join(STARTER, member, 'node_modules');
    const to = join(project, member, 'node_modules');
    mkdirSync(to);
    const link = (src: string, dest: string) => {
      const real = realpathSync(src);
      const own = relative(STARTER, real);
      const mine = !own.startsWith('..') && !own.split(sep).includes('node_modules');
      symlinkSync(mine ? join(project, own) : real, dest);
    };
    for (const entry of readdirSync(from)) {
      if (entry.startsWith('.') && entry !== '.bin') continue;
      if (!entry.startsWith('@')) {
        link(join(from, entry), join(to, entry));
        continue;
      }
      mkdirSync(join(to, entry));
      for (const pkg of readdirSync(join(from, entry)))
        link(join(from, entry, pkg), join(to, entry, pkg));
    }
  };

  /** A tool from a member's node_modules/.bin, in that member's folder; its output on failure. */
  const run = (member: string, tool: string, args: string[], env: Record<string, string> = {}) => {
    const dir = join(project, member);
    try {
      return execFileSync(join(dir, 'node_modules/.bin', tool), args, {
        cwd: dir,
        env: { ...process.env, CI: '1', NO_COLOR: '1', FORCE_COLOR: '0', ...env },
        encoding: 'utf8',
        stdio: 'pipe',
      }).replace(ANSI, '');
    } catch (e) {
      const { stdout, stderr } = e as { stdout?: string; stderr?: string };
      throw new Error(
        `${member}: ${tool} ${args.join(' ')} failed\n${stdout ?? ''}${stderr ?? ''}`,
        {
          cause: e,
        },
      );
    }
  };

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'create-features-'));
    project = createApp({
      targetDir: join(root, 'app'),
      name: '@starter/app',
      templateDir: STARTER,
      version: '0.0.0',
      apps: ['api', 'web', 'mobile'],
      features: [],
    });
    symlinkSync(join(STARTER, 'apps/api/node_modules'), join(project, 'apps/api/node_modules'));
    symlinkSync(join(PLATFORM, 'node_modules'), join(project, 'node_modules'));
    for (const m of MEMBERS) linkModules(m);
    run('apps/api', 'prisma', ['generate']);
  }, 120_000);

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('compiles, every app and package', () => {
    for (const m of ['apps/api', ...MEMBERS]) run(m, 'tsc', ['--noEmit']);
  }, 600_000);

  it('passes its linters', () => {
    for (const m of ['apps/api', 'apps/web', 'apps/mobile']) run(m, 'eslint', ['.']);
  }, 600_000);

  it('keeps Prettier’s format, and its types are its cut document’s', () => {
    run('.', 'prettier', ['--check', '.']);
    run('packages/api-types', 'openapi-typescript', [
      '../../apps/api/openapi.json',
      '-o',
      'src/schema.d.ts',
      '--default-non-nullable=false',
      '--check',
    ]);
    expect(readFileSync(join(project, 'apps/api/openapi.json'), 'utf8')).not.toContain(
      '/api/v1/subscriptions',
    );
  }, 300_000);

  it.skipIf(!DB)(
    'serves the document its openapi.json says, on its own tables',
    () => {
      run('apps/api', 'prisma', ['migrate', 'deploy'], { DATABASE_URL: DB! });
      run('apps/api', 'vitest', ['run', '--project', 'e2e', 'test/e2e/openapi.e2e-spec.ts'], {
        APP_TEMPLATE_DATABASE_URL: DB!,
      });
    },
    300_000,
  );
});
