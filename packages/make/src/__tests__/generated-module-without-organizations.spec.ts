import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// The starter's features as create-rawasi leaves them out (its source: a test-only import).
import { settleProject } from '../../../create-app/src/features';
import { makeModule } from '../index';
import { emptyOf, everyFactory, filled } from './filled';

/**
 * The generator in a project made without organizations (`create-rawasi --features
 * accounts,cms`): each module's records are the app's, and its keys the staff's (their roles hold
 * them). A chain of refs and a ref to the users must compile, lint and pass their specs; with
 * MAKE_TEST_DATABASE_URL (an empty database), migrate without drift, fill themselves with made-up
 * rows (and every table that project has) and pass their e2e specs.
 */
const STARTER = resolve(__dirname, '../../../../templates/monorepo/apps/api');
/**
 * Its own schema of the test database: the other generated-project specs run beside it, in
 * public, and each empties its schema first.
 */
const SCHEMA = 'noorg_test';
const withSchema = (url: string) => {
  const u = new URL(url);
  u.searchParams.set('schema', SCHEMA);
  return u.toString();
};
const BASE = process.env.MAKE_TEST_DATABASE_URL;
const DB = BASE && withSchema(BASE);
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
const TEXT = new Set(['.ts', '.tsx', '.json', '.md', '.prisma', '.sql', '.example', '.mjs', '.js']);

function* files(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules') continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

describe('a generated module, in a project without organizations', () => {
  let project: string;
  let root: string;
  const run = (bin: string, args: string[], env: Record<string, string> = {}) =>
    execFileSync(
      join(root, bin === 'prettier' ? '../../node_modules/.bin' : 'node_modules/.bin', bin),
      args,
      {
        cwd: bin === 'prettier' ? project : root,
        env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...env },
        encoding: 'utf8',
        stdio: 'pipe',
      },
    ).replace(ANSI, '');

  beforeAll(async () => {
    project = join(mkdtempSync(join(tmpdir(), 'make-noorg-')), 'app');
    root = join(project, 'apps/api');
    const skip = new Set(['node_modules', 'dist', 'generated', 'coverage', '.env']);
    cpSync(STARTER, root, { recursive: true, filter: (src) => !skip.has(basename(src)) });
    symlinkSync(join(STARTER, 'node_modules'), join(root, 'node_modules'), 'dir');
    for (const f of ['.prettierrc.json', '.prettierignore'])
      cpSync(join(STARTER, '../..', f), join(project, f));
    symlinkSync(join(STARTER, '../../../../node_modules'), join(project, 'node_modules'), 'dir');
    // As create-rawasi makes it: the site's content and the files kept, organizations (and billing) left out,
    // then laid out by Prettier.
    settleProject(
      project,
      ['accounts', 'cms', 'spreadsheets'],
      [...files(project)].filter((f) => TEXT.has(extname(f))),
    );
    run('prettier', ['--write', 'apps/api', '--log-level', 'warn']);
    await everyFactory(root);
    await makeModule({
      root,
      resource: 'properties',
      fields: 'name:string city:string',
      now: new Date('2027-01-02T03:05:00Z'),
    });
    await makeModule({
      root,
      resource: 'units',
      fields: 'propertyId:ref:properties label:string kind:enum:apartment|shop|office',
      now: new Date('2027-01-02T03:05:01Z'),
    });
    await makeModule({
      root,
      resource: 'leases',
      fields: 'unitId:ref:units managerId:ref:users? startDate:date rent:money',
      now: new Date('2027-01-02T03:05:02Z'),
    });
    run('prisma', ['generate'], { DATABASE_URL: DB ?? 'postgresql://x@localhost/x' });
  });
  afterAll(() => rmSync(join(project, '..'), { recursive: true, force: true }));

  it('keeps its records the app’s, its keys the staff’s', () => {
    const schema = readFileSync(join(root, 'prisma/schema.prisma'), 'utf8');
    expect(schema).not.toContain('model Organization');
    expect(schema).not.toMatch(/organizationId/);
    const repo = readFileSync(join(root, 'src/modules/leases/leases.repository.ts'), 'utf8');
    expect(repo).toContain('db.unit.count({ where: { id } })');
    expect(repo).not.toContain('organizationId');
    // A file's names are looked for among all of the app's records.
    expect(
      readFileSync(join(root, 'src/modules/leases/leases.sheet.ts'), 'utf8').match(/scope: '\w+'/g),
    ).toEqual(["scope: 'app'", "scope: 'app'"]);
    const perms = readFileSync(join(root, 'src/common/permissions.ts'), 'utf8');
    expect(perms).toMatch(/resource: 'leases',[\s\S]*?platform: CRUD_ACTIONS,/);
    // Its made-up rows are the app's too, and the seed's places went with their feature.
    const demo = readFileSync(join(root, 'prisma/demo/modules/leases.ts'), 'utf8');
    expect(demo).toContain('if (await prisma.lease.count()) return;');
    expect(demo).not.toMatch(/organization/i);
    expect(readFileSync(join(root, 'prisma/demo/index.ts'), 'utf8')).not.toMatch(/places/i);
  });

  it('compiles, lints and passes its service specs', () => {
    expect(() => run('tsc', ['--noEmit'])).not.toThrow();
    expect(() => run('eslint', ['src', 'test', 'prisma'])).not.toThrow();
    expect(() =>
      run('prettier', ['--check', 'apps/api/src', 'apps/api/test', 'apps/api/prisma/demo']),
    ).not.toThrow();
    const out = run('vitest', ['run', '--project', 'unit', 'src/modules']);
    expect(out).not.toMatch(/failed/);
  });

  it.runIf(DB)('migrates without drift and passes the e2e specs', () => {
    const env = { DATABASE_URL: DB!, APP_TEMPLATE_DATABASE_URL: DB! };
    execFileSync(
      join(root, 'node_modules/.bin/prisma'),
      ['db', 'execute', '--stdin', '--url', DB!],
      {
        cwd: root,
        input: `DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA};`,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );
    run('prisma', ['migrate', 'deploy'], env);
    run(
      'prisma',
      [
        'migrate',
        'diff',
        '--from-url',
        DB!,
        '--to-schema-datamodel',
        'prisma/schema.prisma',
        '--exit-code',
      ],
      env,
    );
    const rows = filled(root, DB!);
    expect(rows).toMatchObject({ Property: 25, Unit: 25, Lease: 25 });
    expect(emptyOf(rows)).toEqual([]);
    const out = run(
      'vitest',
      [
        'run',
        '--project',
        'e2e',
        ...['properties', 'units', 'leases', 'demo', 'odd-input'].map(
          (m) => `test/e2e/${m}.e2e-spec.ts`,
        ),
      ],
      env,
    );
    expect(out).toMatch(/Test Files {2}5 passed/);
    expect(out).not.toMatch(/failed/);
  });
});
