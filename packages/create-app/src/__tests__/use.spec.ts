import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { makeModule } from '@rawasi/make';
import { afterEach, describe, expect, it } from 'vitest';
import { addFeatures } from '../add';
import type { Database, Engine } from '../engines';
import { FEATURE_NAMES, type FeatureName } from '../features';
import { createApp, type Ports } from '../index';
import { MIGRATIONS, readManifest, walk } from '../merge';
import { useEngine, type UseOptions } from '../use';

const STARTER = resolve(__dirname, '../../../../templates/monorepo');
const PRETTIER = resolve(STARTER, '../../node_modules/.bin/prettier');
/** What the CLI does once the packages are installed: the project's Prettier over all of it. */
const format = (dir: string) =>
  execFileSync(PRETTIER, ['--write', '.', '--log-level', 'warn'], { cwd: dir, stdio: 'pipe' });

describe('rawasi db use', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  /** A project as create-rawasi makes it, laid out by Prettier, its API's packages installed. */
  const project = (o: {
    features: readonly FeatureName[];
    engine?: Engine;
    database?: Database;
    ports?: Ports;
  }) => {
    const d = mkdtempSync(join(tmpdir(), 'create-use-'));
    dirs.push(d);
    const root = createApp({
      targetDir: join(d, 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      apps: o.features.includes('cms') ? ['api', 'web', 'mobile', 'site'] : ['api'],
      ...o,
    });
    format(root);
    symlinkSync(join(STARTER, 'apps/api/node_modules'), join(root, 'apps/api/node_modules'));
    return root;
  };
  const move = (root: string, o: Omit<UseOptions, 'root'>) =>
    useEngine({ root, templateDir: STARTER, format, now: new Date('2030-01-02T03:04:05Z'), ...o });
  const text = (root: string, file: string) => readFileSync(join(root, file), 'utf8');
  const write = (root: string, file: string, content: string) => {
    mkdirSync(join(root, file, '..'), { recursive: true });
    writeFileSync(join(root, file), content);
  };
  const migrations = (root: string) =>
    readdirSync(join(root, MIGRATIONS)).filter((d) => /^\d/.test(d));

  it('makes a project on PostgreSQL what it would be made on MySQL', () => {
    const root = project({ features: FEATURE_NAMES });
    const r = move(root, { engine: 'mysql' });
    expect(r).toMatchObject({
      ...{ from: 'postgresql', database: 'docker', migration: `${MIGRATIONS}/20300102030405_init` },
      ...{ merged: [], conflicts: [], kept: [], byHand: [], env: false },
    });
    const fresh = project({ features: FEATURE_NAMES, engine: 'mysql' });
    const files = (dir: string) => walk(dir).filter((f) => !/\/migrations\/\d/.test(f));
    expect(files(root).sort()).toEqual(files(fresh).sort());
    for (const f of files(fresh)) expect(text(root, f), f).toBe(text(fresh, f));
    // One migration for its tables, all of them.
    expect(migrations(root)).toEqual(['20300102030405_init']);
    const tables = (sql: string) => [...sql.matchAll(/^CREATE TABLE `(\w+)`/gm)].map((m) => m[1]!);
    const made = tables(text(root, `${r.migration}/migration.sql`));
    expect(made.length).toBeGreaterThan(30);
    expect(made.sort()).toEqual(
      migrations(fresh)
        .flatMap((m) => tables(text(fresh, `${MIGRATIONS}/${m}/migration.sql`)))
        .sort(),
    );
  }, 300_000);

  it('keeps the project’s own: its models, settings and changes; and says what is by hand', async () => {
    const root = project({ features: ['accounts'] });
    const api = join(root, 'apps/api');
    await makeModule({
      root: api,
      resource: 'customers',
      fields: 'name:string mobile:mobile notes:text? credit:money',
      now: new Date('2027-03-04T05:06:07Z'),
    });
    // A migration of its own that does more than its tables; rows, a check and a partial index.
    write(
      root,
      `${MIGRATIONS}/20270401000000_cities/migration.sql`,
      `-- The cities we deliver to
INSERT INTO "customers" ("id") VALUES ('1');
ALTER TABLE "customers" ADD COLUMN "city" TEXT;
CREATE UNIQUE INDEX "customers_open" ON "customers" ("name")
  WHERE "notes" IS NULL;
ALTER TABLE "customers" ADD CONSTRAINT "credit_ok" CHECK ("credit" >= 0);
DO $$ BEGIN PERFORM 1; END $$;
`,
    );
    // The function names are kept by, as after an update of @rawasi/arabic: MySQL needs none.
    write(
      root,
      `${MIGRATIONS}/20270402000000_sound_key_again/migration.sql`,
      `${text(root, `${MIGRATIONS}/20261223000001_sound_key/migration.sql`)}
ALTER TABLE "customers" DROP COLUMN "sound_text",
    ADD COLUMN "sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("name")) STORED;
`,
    );
    const schema = 'apps/api/prisma/schema.prisma';
    write(root, schema, text(root, schema).replace('  credit ', '  city String?\n  credit '));
    write(
      root,
      'apps/api/src/modules/customers/report.ts',
      `import { Prisma } from '../../generated/prisma/client';
// Prisma.sql in a comment is nothing to move
export const top = Prisma.sql\`SELECT DISTINCT ON (name) * FROM customers\`;
export const like = { name: { contains: 'x', mode: 'insensitive' } };
`,
    );
    // Its database's data, its settings, a script and a CI step of its own.
    write(root, '.data/postgres/PG_VERSION', '16\n');
    write(
      root,
      'apps/api/.env',
      text(root, 'apps/api/.env.example')
        .replace(/^DATABASE_URL=.*$/m, 'DATABASE_URL=postgresql://app:s3cret@127.0.0.1:54400/app')
        .replace(/^JWT_SECRET=$/m, 'JWT_SECRET=ours'),
    );
    const manifest = JSON.parse(text(root, 'package.json')) as {
      scripts: Record<string, string>;
      pnpm: Record<string, string[]>;
    };
    manifest.scripts.dev = 'echo ours';
    manifest.pnpm.ignoredBuiltDependencies!.push('ours');
    write(root, 'package.json', `${JSON.stringify(manifest, null, 2)}\n`);
    const ci = '.github/workflows/ci.yml';
    write(root, ci, `${text(root, ci).trimEnd()}\n      - run: echo ours\n`);

    const r = move(root, { engine: 'mariadb', ports: { mysql: 3307 } });
    expect(r.conflicts).toEqual([]);
    expect(r.merged).toEqual(expect.arrayContaining([ci, 'package.json']));
    expect(r.kept).toEqual(['package.json: scripts.dev']);
    expect(r.byHand).toEqual([
      `${MIGRATIONS}/20270401000000_cities/migration.sql:2: INSERT INTO "customers" ("id") VALUES ('1');`,
      `${MIGRATIONS}/20270401000000_cities/migration.sql:4: CREATE UNIQUE INDEX "customers_open" ON "customers" ("name")`,
      `${MIGRATIONS}/20270401000000_cities/migration.sql:6: ALTER TABLE "customers" ADD CONSTRAINT "credit_ok" CHECK ("credit" >= 0);`,
      `${MIGRATIONS}/20270401000000_cities/migration.sql:7: DO $$ BEGIN PERFORM 1; END $$;`,
      'apps/api/src/modules/customers/report.ts:3: export const top = Prisma.sql`SELECT DISTINCT ON (name) * FROM customers`;',
      "apps/api/src/modules/customers/report.ts:4: export const like = { name: { contains: 'x', mode: 'insensitive' } };",
    ]);

    // Its model with the starter's, in the schema and in the one migration.
    expect(text(root, schema)).toMatch(/provider = "mysql"/);
    expect(text(root, schema)).toMatch(/^model Customer \{\n\s+id\s+String\s+.*@db\.Char\(36\)$/m);
    expect(migrations(root)).toEqual(['20300102030405_init']);
    const sql = text(root, `${r.migration}/migration.sql`);
    expect(sql).toMatch(/CREATE TABLE `customers` \([^;]*`city` LONGTEXT NULL,/);
    expect(sql).toMatch(/CREATE TABLE `customers` \([^;]*`search_text` LONGTEXT GENERATED ALWAYS/);
    expect(sql).toMatch(/CREATE TABLE `customers` \([^;]*`sound_text` LONGTEXT GENERATED ALWAYS/);

    // MariaDB wherever it runs, on the port given; what the project wrote stays.
    expect(text(root, 'docker-compose.yml')).toContain('image: mariadb:11.8');
    expect(text(root, 'docker-compose.yml')).toContain("ports: ['127.0.0.1:3307:3306']");
    expect(text(root, ci)).toContain('image: mariadb:11.8');
    expect(text(root, ci)).toContain('- run: echo ours');
    const pkg = JSON.parse(text(root, 'package.json')) as typeof manifest;
    expect(pkg.scripts).toMatchObject({
      ...{ dev: 'echo ours', 'db:start': 'docker compose up -d --wait' },
    });
    expect(pkg.pnpm.ignoredBuiltDependencies).toContain('ours');
    expect(pkg.pnpm.ignoredBuiltDependencies!.join()).not.toContain('@embedded-postgres/');
    expect(readManifest(root)).toMatchObject({
      ...{ engine: 'mariadb', database: 'docker', ports: { mysql: 3307 }, features: ['accounts'] },
    });

    // Its .env: the new address, the old one above it, its secret; the new example's texts.
    expect(r.env).toBe(true);
    const env = text(root, 'apps/api/.env');
    expect(env).toContain(
      "# PostgreSQL's, where the data still is: postgresql://app:s3cret@127.0.0.1:54400/app\nDATABASE_URL=mysql://root:app@127.0.0.1:3307/app\n",
    );
    expect(env).toMatch(/^JWT_SECRET=ours$/m);
    expect(env).toMatch(/^EMAIL_DRIVER=smtp$/m);
    expect(env).not.toContain('.data/postgres,');
    // The old data stays, out of git as before.
    expect(existsSync(join(root, '.data/postgres/PG_VERSION'))).toBe(true);
    expect(text(root, '.gitignore')).toMatch(/^\.data$/m);
    expect(text(root, '.dockerignore')).toMatch(/^\.data$/m);

    // A feature added afterwards comes for the database it is on now.
    const now = new Date('2030-02-03T04:05:06Z');
    const added = addFeatures({ root, features: ['audit'], templateDir: STARTER, format, now });
    expect(added.conflicts).toEqual([]);
    expect(added.migrations.length).toBeGreaterThan(0);
    for (const m of added.migrations)
      expect(text(root, `${m}/migration.sql`)).not.toMatch(/^(CREATE|ALTER) TABLE "/m);
    expect(readManifest(root)).toMatchObject({ engine: 'mariadb', database: 'docker' });
  }, 300_000);

  it('goes from MySQL to MariaDB with its tables as they are', () => {
    const root = project({
      ...{ features: ['accounts'], engine: 'mysql', ports: { mysql: 3310, mailpit: 8030 } },
    });
    write(root, 'apps/api/.env', 'DATABASE_URL=mysql://root:app@127.0.0.1:3310/app\n');
    const before = migrations(root);
    const schema = text(root, 'apps/api/prisma/schema.prisma');
    const r = move(root, { engine: 'mariadb' });
    expect(r).toMatchObject({ from: 'mysql', database: 'docker', byHand: [], env: false });
    expect(r.migration).toBeUndefined();
    expect(migrations(root)).toEqual(before);
    expect(text(root, 'apps/api/prisma/schema.prisma')).toBe(schema);
    // On the ports it had.
    const compose = text(root, 'docker-compose.yml');
    expect(compose).toContain('image: mariadb:11.8');
    expect(compose).toContain("ports: ['127.0.0.1:3310:3306']");
    expect(compose).toContain("ports: ['127.0.0.1:1025:1025', '127.0.0.1:8030:8025']");
    expect(readManifest(root)).toMatchObject({ engine: 'mariadb', ports: { mysql: 3310 } });
  }, 300_000);

  it('uses a server of one’s own, at the address given or the one it has', () => {
    const root = project({ features: [], database: 'local' });
    write(root, 'apps/api/.env', 'DATABASE_URL="postgresql://me@db.example.com/acme"\n');
    const r = move(root, { engine: 'mysql', databaseUrl: 'mysql://me:pw@db.example.com/acme' });
    // A project of the structure only has no table to make.
    expect(r).toMatchObject({ database: 'local', env: true });
    expect(r.migration).toBeUndefined();
    expect(migrations(root)).toEqual([]);
    expect(text(root, 'apps/api/.env')).toMatch(/^DATABASE_URL=mysql:\/\/me:pw@db\.example\.com/m);
    expect(existsSync(join(root, 'docker-compose.yml'))).toBe(false);
    // MariaDB takes MySQL's addresses: the server it is on already.
    expect(move(root, { engine: 'mariadb' }).env).toBe(false);
  }, 300_000);

  it('refuses what cannot move, and writes nothing', () => {
    const root = project({ features: ['accounts'] });
    const schema = 'apps/api/prisma/schema.prisma';
    write(root, schema, `${text(root, schema)}\nmodel Trip {\n  id Int @id\n  stops String[]\n}\n`);
    const all = () => walk(root).map((f) => [f, readFileSync(join(root, f)).toString('base64')]);
    const before = all();
    expect(() => move(root, { engine: 'mysql' })).toThrow(/Trip\.stops: String\[\] is a list/);
    expect(() => move(root, { engine: 'postgresql' })).toThrow(/on PostgreSQL already/);
    expect(() => move(root, { engine: 'mysql', database: 'embedded' })).toThrow(/docker or local/);
    expect(() =>
      move(root, { engine: 'mysql', databaseUrl: 'postgresql://me@localhost/acme' }),
    ).toThrow(/not an address of MySQL/);
    expect(all()).toEqual(before);
    rmSync(join(root, 'apps/api/node_modules'));
    expect(() => move(root, { engine: 'mysql' })).toThrow(/pnpm install first/);

    const mysql = project({ features: [], engine: 'mysql' });
    expect(() => move(mysql, { engine: 'postgresql' })).toThrow(/does not move to PostgreSQL/);
    // Made before a project could choose: its code is PostgreSQL's.
    write(mysql, 'package.json', text(mysql, 'package.json').replace(/\s*"engine": "mysql",/, ''));
    expect(() => move(mysql, { engine: 'mariadb' })).toThrow(/before there was a choice/);
  }, 300_000);
});
