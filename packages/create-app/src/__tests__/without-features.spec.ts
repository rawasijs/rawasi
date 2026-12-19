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
import type { FeatureName } from '../features';
import { createApp } from '../index';

/**
 * Projects made without the features the starter can leave out: with accounts only
 * (organizations, subscriptions, the site's content and so the public site left out), and with
 * the structure only (accounts left out too). Laid out by Prettier as the CLI does, each must
 * still compile, pass its linters and its tests, and its types must be the API's document's. Their
 * packages come from the starter's installed ones (the scope stays `@starter`, so the project's
 * own resolve to its folders). With CREATE_TEST_DATABASE_URL (an empty database), the API's e2e
 * tests run too, one of them checking its cut openapi.json against its code.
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

const VARIANTS: { name: string; features: FeatureName[]; gone: string[]; kept: string[] }[] = [
  {
    name: 'accounts only (every other feature left out)',
    features: ['accounts'],
    gone: [
      '/api/v1/subscriptions',
      '/api/v1/members',
      '/api/v1/cms',
      '/api/v1/audit',
      '/api/v1/attachments',
      '/api/v1/spreadsheets',
      '/api/v1/invoicing',
      '/api/v1/notifications',
      '/api/v1/assistant',
      '/api/v1/whatsapp',
      'x-organization-id',
    ],
    kept: ['/api/v1/auth/login', '/api/v1/platform/users'],
  },
  {
    name: 'the structure only (no accounts either)',
    features: [],
    gone: ['/api/v1/auth', '/api/v1/platform', 'x-organization-id'],
    kept: ['/api/v1/health/ready'],
  },
];

describe.each(VARIANTS)('a project with $name', ({ features, gone, kept }) => {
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
      features,
    });
    symlinkSync(join(STARTER, 'apps/api/node_modules'), join(project, 'apps/api/node_modules'));
    symlinkSync(join(PLATFORM, 'node_modules'), join(project, 'node_modules'));
    for (const m of MEMBERS) linkModules(m);
    run('apps/api', 'prisma', ['generate']);
    // What the CLI does once the packages are installed.
    run('.', 'prettier', ['--write', '.', '--log-level', 'warn']);
  }, 120_000);

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('compiles, every app and package', () => {
    for (const m of ['apps/api', ...MEMBERS]) run(m, 'tsc', ['--noEmit']);
  }, 600_000);

  it('passes its linters', () => {
    for (const m of ['apps/api', 'apps/web', 'apps/mobile']) run(m, 'eslint', ['.']);
  }, 600_000);

  it('passes its unit tests: the API’s, the web app’s and the phone app’s', () => {
    run('apps/api', 'vitest', ['run', '--project', 'unit']);
    run('apps/web', 'vitest', ['run']);
    run('apps/mobile', 'jest', ['--ci']);
  }, 600_000);

  it('has its types made from its cut document', () => {
    run('packages/api-types', 'openapi-typescript', [
      '../../apps/api/openapi.json',
      '-o',
      'src/schema.d.ts',
      '--default-non-nullable=false',
      '--check',
    ]);
    const document = readFileSync(join(project, 'apps/api/openapi.json'), 'utf8');
    for (const text of gone) expect(document).not.toContain(text);
    for (const text of kept) expect(document).toContain(text);
  }, 300_000);

  it.skipIf(!DB)(
    'passes its e2e tests on its own tables, the document its openapi.json says among them',
    () => {
      run('apps/api', 'prisma', ['migrate', 'deploy'], { DATABASE_URL: DB! });
      run('apps/api', 'vitest', ['run', '--project', 'e2e'], { APP_TEMPLATE_DATABASE_URL: DB! });
    },
    600_000,
  );
});
