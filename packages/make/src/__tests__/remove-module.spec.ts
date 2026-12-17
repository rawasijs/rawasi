import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeJob, makeModule, removeModule } from '../index';

/**
 * Modules made by the generator, taken back out of a copy of the starter: what goes, what stays,
 * and that the project still compiles. With MAKE_TEST_DATABASE_URL the migrations run too (in
 * their own schema, so this file and the generator's run side by side): the table, its enum and
 * the roles' keys go, and nothing drifts.
 */
const STARTER = resolve(__dirname, '../../../../templates/monorepo/apps/api');
const DB = process.env.MAKE_TEST_DATABASE_URL;
const SCHEMA = 'remove_test';
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

const withSchema = (url: string) => {
  const u = new URL(url);
  u.searchParams.set('schema', SCHEMA);
  return u.toString();
};

describe('rawasi remove:module', () => {
  let root: string;
  const read = (f: string) => readFileSync(join(root, f), 'utf8');
  const run = (bin: string, args: string[], env: Record<string, string> = {}, input?: string) =>
    // Prettier is the monorepo's: its config and ignore file at the root, run from there.
    execFileSync(
      join(root, bin === 'prettier' ? '../../node_modules/.bin' : 'node_modules/.bin', bin),
      args,
      {
        cwd: bin === 'prettier' ? join(root, '../..') : root,
        env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...env },
        encoding: 'utf8',
        stdio: 'pipe',
        input,
      },
    ).replace(ANSI, '');
  const env = () => ({ DATABASE_URL: withSchema(DB!) });
  const sql = (statement: string) =>
    execFileSync('psql', [DB!, '-Atq', '-c', statement], { encoding: 'utf8' }).trim();
  const deploy = () => run('prisma', ['migrate', 'deploy'], env());
  const noDrift = () =>
    run(
      'prisma',
      [
        'migrate',
        'diff',
        '--from-url',
        withSchema(DB!),
        '--to-schema-datamodel',
        'prisma/schema.prisma',
        '--exit-code',
      ],
      env(),
    );

  beforeAll(async () => {
    // A project as create-app makes it: the API in apps/api, Prettier and its config at the root.
    const project = join(mkdtempSync(join(tmpdir(), 'remove-')), 'app');
    root = join(project, 'apps/api');
    const skip = new Set(['node_modules', 'dist', 'generated', 'coverage']);
    cpSync(STARTER, root, { recursive: true, filter: (src) => !skip.has(basename(src)) });
    symlinkSync(join(STARTER, 'node_modules'), join(root, 'node_modules'), 'dir');
    for (const f of ['.prettierrc.json', '.prettierignore'])
      cpSync(join(STARTER, '../..', f), join(project, f));
    symlinkSync(join(STARTER, '../../../../node_modules'), join(project, 'node_modules'), 'dir');
    const make = (resource: string, fields: string, at: string) =>
      makeModule({ root, resource, fields, now: new Date(at) });
    await make('properties', 'name:string city:string', '2027-03-01T00:00:00Z');
    await make(
      'units',
      'propertyId:ref:properties label:string kind:enum:apartment|shop|office',
      '2027-03-01T00:00:01Z',
    );
    await make(
      'leases',
      'unitId:ref:units managerId:ref:users? startDate:date status:enum:draft|active|ended?',
      '2027-03-01T00:00:02Z',
    );
    await make('categories', 'name:string parentId:ref:categories?', '2027-03-01T00:00:03Z');
    await make(
      'tasks',
      'title:string openedById:ref:users assigneeId:ref:users?',
      '2027-03-01T00:00:04Z',
    );
    await makeJob({ root, name: 'release-units', module: 'units', cron: '0 3 * * *' });
    await makeJob({ root, name: 'close-lease', module: 'leases', data: 'leaseId:uuid' });
    run('prisma', ['generate'], { DATABASE_URL: DB ?? 'postgresql://x@localhost/x' });
    if (DB) {
      execFileSync(
        join(root, 'node_modules/.bin/prisma'),
        ['db', 'execute', '--stdin', '--url', DB],
        {
          cwd: root,
          input: `DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA};`,
          stdio: ['pipe', 'pipe', 'pipe'],
        },
      );
      deploy();
      // Roles someone made while the modules were there: one of the app's staff, one of an
      // organization's own.
      sql(
        `INSERT INTO ${SCHEMA}.roles (id, name, permissions, updated_at) VALUES (gen_random_uuid(), 'Clerk', ARRAY['leases:view', 'units:view', 'leases:delete', 'users:view'], now())`,
      );
      sql(
        `INSERT INTO ${SCHEMA}.organizations (id, name, updated_at) VALUES ('00000000-0000-4000-8000-0000000000a1', 'Org', now())`,
      );
      sql(
        `INSERT INTO ${SCHEMA}.organization_roles (id, organization_id, name, permissions, updated_at) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-0000000000a1', 'Agent', ARRAY['units:view', 'leases:update', 'members:view'], now())`,
      );
    }
  }, 300_000);
  afterAll(() => rmSync(join(root, '../../..'), { recursive: true, force: true }));

  it('refuses while another model points at it, and changes nothing', async () => {
    await expect(removeModule({ root, resource: 'units', now: new Date(0) })).rejects.toThrow(
      'Lease.unit points at Unit: remove it first',
    );
    expect(existsSync(join(root, 'src/modules/units'))).toBe(true);
    expect(read('prisma/schema.prisma')).toContain('model Unit {');
  });

  it('refuses while other code imports it or names its table in SQL', async () => {
    const report = join(root, 'src/report.ts');
    writeFileSync(
      report,
      "import { LEASE_STATUS_VALUES } from './modules/leases/leases.enums';\nexport const all = LEASE_STATUS_VALUES;\n",
    );
    await expect(removeModule({ root, resource: 'leases', now: new Date(0) })).rejects.toThrow(
      'Still used by src/report.ts: change it first',
    );
    writeFileSync(report, 'export const q = `SELECT count(*) FROM leases`;\n');
    await expect(removeModule({ root, resource: 'leases', now: new Date(0) })).rejects.toThrow(
      /src\/report\.ts/,
    );
    rmSync(report);
    expect(existsSync(join(root, 'src/modules/leases'))).toBe(true);
  });

  it('takes a module out: code, registration, permissions, model, enum, reverse lists', async () => {
    const done = await removeModule({
      root,
      resource: 'leases',
      now: new Date('2027-03-02T00:00:00Z'),
    });
    expect(done.removed).toEqual(['src/modules/leases', 'test/e2e/leases.e2e-spec.ts']);
    expect(done.dropMigration).toBe('prisma/migrations/20270302000000_drop_leases/migration.sql');
    expect(existsSync(join(root, 'src/modules/leases'))).toBe(false);
    expect(existsSync(join(root, 'test/e2e/leases.e2e-spec.ts'))).toBe(false);
    expect(read('src/app.module.ts')).not.toContain('Leases');
    const perms = read('src/common/permissions.ts');
    expect(perms).not.toContain('leases');
    expect(perms).toContain("resource: 'units'");
    const schema = read('prisma/schema.prisma');
    expect(schema).not.toMatch(/model Lease \{|enum LeaseStatus|Lease\[\]/);
    // The organization's reverse list goes too; the other modules' stay.
    expect(schema).toMatch(/model Organization \{[\s\S]*?\n {2}units +Unit\[\]/);
    expect(schema).toContain('model Unit {');
    expect(read(done.dropMigration)).toBe(
      [
        '-- The leases module was removed (rawasi remove:module): its table, and its data, go.',
        'DROP TABLE "leases";',
        'DROP TYPE "LeaseStatus";',
        '',
      ].join('\n'),
    );
    const keys = read('prisma/migrations/20270302000001_roles_without_leases/migration.sql');
    expect(keys).toContain("WHERE split_part(p, ':', 1) <> 'leases'");
    // The app's roles and each organization's.
    expect(keys).toContain('UPDATE "roles"');
    expect(keys).toContain('UPDATE "organization_roles"');
    // The old migrations stay as they were committed.
    expect(read('prisma/migrations/20270301000002_leases/migration.sql')).toContain(
      'CREATE TABLE "leases"',
    );
  });

  it('takes out named relations: twice at users, and a module pointing at itself', async () => {
    await removeModule({ root, resource: 'tasks', now: new Date('2027-03-02T00:00:00Z') });
    await removeModule({ root, resource: 'categories', now: new Date('2027-03-02T00:00:00Z') });
    const schema = read('prisma/schema.prisma');
    // Whole names: the starter's own CmsCategory stays.
    expect(schema).not.toMatch(/\bTask\b|\bCategory\b/);
    expect(schema).toMatch(/\bmodel CmsCategory \{/);
    expect(schema).toMatch(/model User \{[\s\S]*?refreshTokens +RefreshToken\[\]/);
  });

  it('leaves a project that compiles and lints', () => {
    run('prisma', ['generate'], { DATABASE_URL: DB ?? 'postgresql://x@localhost/x' });
    expect(() => run('tsc', ['--noEmit'])).not.toThrow();
    expect(() => run('eslint', ['src', 'test'])).not.toThrow();
    expect(() => run('prettier', ['--check', 'apps/api/src', 'apps/api/test'])).not.toThrow();
  });

  it.runIf(DB)('drops the table and its enum, and takes its keys off every role', () => {
    deploy();
    expect(sql(`SELECT to_regclass('${SCHEMA}.leases') IS NULL`)).toBe('t');
    expect(
      sql(
        `SELECT count(*) FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = '${SCHEMA}' AND t.typname = 'LeaseStatus'`,
      ),
    ).toBe('0');
    expect(
      sql(`SELECT array_to_string(permissions, ',') FROM ${SCHEMA}.roles WHERE name = 'Clerk'`),
    ).toBe('units:view,users:view');
    expect(
      sql(
        `SELECT array_to_string(permissions, ',') FROM ${SCHEMA}.organization_roles WHERE name = 'Agent'`,
      ),
    ).toBe('units:view,members:view');
    expect(() => noDrift()).not.toThrow();
  });

  it('then takes the parent out, with its scheduled job', async () => {
    const done = await removeModule({
      root,
      resource: 'units',
      now: new Date('2027-03-02T00:00:00Z'),
    });
    const schedules = read('src/jobs/schedules.ts');
    expect(schedules).not.toMatch(/RELEASE_UNITS|modules\/units/);
    expect(schedules).toContain('rawasi:schedules');
    expect(read('prisma/schema.prisma')).not.toMatch(/model Unit \{|enum UnitKind|Unit\[\]/);
    // Made in the same second as the earlier removals: still after them.
    expect(done.dropMigration).toBe('prisma/migrations/20270302000006_drop_units/migration.sql');
    expect(read(done.dropMigration)).toContain('DROP TYPE "UnitKind";');
    run('prisma', ['generate'], { DATABASE_URL: DB ?? 'postgresql://x@localhost/x' });
    expect(() => run('tsc', ['--noEmit'])).not.toThrow();
    if (DB) {
      deploy();
      expect(() => noDrift()).not.toThrow();
    }
  });

  it('refuses a module that is not there', async () => {
    await expect(removeModule({ root, resource: 'units', now: new Date(0) })).rejects.toThrow(
      'src/modules/units not found',
    );
  });
});
