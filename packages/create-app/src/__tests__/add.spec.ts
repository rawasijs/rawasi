import { execFileSync } from 'node:child_process';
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
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { addFeatures, parseAddFeatures, withNeeds } from '../add';
import type { FeatureName } from '../features';
import { createApp, CreateAppError, ownVersion } from '../index';
import { readManifest } from '../merge';

const STARTER = resolve(__dirname, '../../../../templates/monorepo');
const PRETTIER = resolve(STARTER, '../../node_modules/.bin/prettier');
/** What the CLI does once the packages are installed: the project's Prettier over all of it. */
const format = (dir: string) =>
  execFileSync(PRETTIER, ['--write', '.', '--log-level', 'warn'], { cwd: dir, stdio: 'pipe' });
const MIGRATIONS = 'apps/api/prisma/migrations';

/** Every file under `dir`, relative, but the migrations' folders (their names carry a time). */
function walk(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(dir, prefix))) {
    const rel = prefix ? `${prefix}/${entry}` : entry;
    if (rel === MIGRATIONS) continue;
    if (statSync(join(dir, rel)).isDirectory()) out.push(...walk(dir, rel));
    else out.push(rel);
  }
  return out;
}
/** The migrations by name, without their time: `roles` → its SQL. */
const migrations = (dir: string) =>
  Object.fromEntries(
    readdirSync(join(dir, MIGRATIONS))
      .filter((d) => /^\d{14}_/.test(d))
      .map((d) => [d.slice(15), readFileSync(join(dir, MIGRATIONS, d, 'migration.sql'), 'utf8')]),
  );

describe('rawasi add', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  /** A project as create-rawasi makes it (laid out by Prettier), with these features. */
  const project = (features: FeatureName[]) => {
    const d = mkdtempSync(join(tmpdir(), 'create-add-'));
    dirs.push(d);
    const target = createApp({
      targetDir: join(d, 'acme'),
      templateDir: STARTER,
      version: '1.0.0',
      apps: ['api', 'web', 'mobile'],
      features,
    });
    format(target);
    return target;
  };
  const add = (root: string, features: FeatureName[], now = new Date('2030-01-02T03:04:05Z')) =>
    addFeatures({ root, features, templateDir: STARTER, format, now });

  /** The project is, file by file, what create-rawasi makes with these features. */
  const expectMadeWith = (root: string, features: FeatureName[]) => {
    const fresh = project(features);
    const files = walk(fresh);
    expect(walk(root).sort()).toEqual(files.sort());
    for (const f of files)
      expect(readFileSync(join(root, f), 'utf8'), f).toBe(readFileSync(join(fresh, f), 'utf8'));
    expect(migrations(root)).toEqual(migrations(fresh));
  };

  it('makes a project of the structure only what it would be made with accounts', () => {
    const root = project([]);
    const r = add(root, ['accounts']);
    expect(r).toMatchObject({ added: ['accounts'], features: ['accounts'], conflicts: [] });
    expect(r.merged).toEqual([]);
    expectMadeWith(root, ['accounts']);
    // Its migrations, in their order, after the project's own (none): named for now.
    expect(r.migrations[0]).toBe(`${MIGRATIONS}/20300102030405_roles`);
    expect(r.migrations[1]).toBe(`${MIGRATIONS}/20300102030406_users`);
    expect(readManifest(root).features).toEqual(['accounts']);
  }, 300_000);

  it('makes a project with accounts what it would be made with the places', () => {
    const root = project(['accounts']);
    const r = add(root, ['places']);
    expect(r).toMatchObject({ added: ['places'], features: ['accounts', 'places'], conflicts: [] });
    expect(r.migrations.map((m) => m.slice(-7))).toEqual(['_places']);
    expectMadeWith(root, ['accounts', 'places']);
  }, 300_000);

  it('brings a package newer than the project, which its features use too', () => {
    const root = project(['accounts']);
    const file = join(root, 'apps/api/package.json');
    type Pkg = { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    const read = () => JSON.parse(readFileSync(file, 'utf8')) as Pkg;
    // As create-rawasi made it before @rawasi/seed was there.
    const old = read();
    delete old.devDependencies['@rawasi/seed'];
    writeFileSync(file, JSON.stringify(old, null, 2));
    const r = add(root, ['places']);
    expect(r.merged).toContain('apps/api/package.json');
    const { dependencies, devDependencies } = read();
    // At this version: the project's own had none.
    expect(devDependencies['@rawasi/seed']).toBe(`^${ownVersion()}`);
    expect(Object.keys(devDependencies)).toEqual(Object.keys(devDependencies).sort());
    expect(dependencies).toEqual(old.dependencies);
    expect({ ...devDependencies, '@rawasi/seed': undefined }).toEqual(old.devDependencies);
  }, 300_000);

  it('keeps the project’s own changes: its modules, migrations, routes and settings', () => {
    const root = project([]);
    const api = join(root, 'apps/api');
    // A module of its own, registered at the generator's markers, with its table and route.
    const appModule = join(api, 'src/app.module.ts');
    writeFileSync(
      appModule,
      readFileSync(appModule, 'utf8')
        .replace(
          '// rawasi:imports',
          "import { NotesModule } from './modules/notes/notes.module';\n// rawasi:imports",
        )
        .replace('    // rawasi:modules', '    NotesModule,\n    // rawasi:modules'),
    );
    mkdirSync(join(api, 'src/modules/notes'), { recursive: true });
    writeFileSync(join(api, 'src/modules/notes/notes.module.ts'), 'export class NotesModule {}\n');
    mkdirSync(join(root, MIGRATIONS, '20990101000000_notes'));
    writeFileSync(join(root, MIGRATIONS, '20990101000000_notes/migration.sql'), 'SELECT 1;\n');
    const document = JSON.parse(readFileSync(join(api, 'openapi.json'), 'utf8')) as {
      paths: Record<string, unknown>;
    };
    document.paths['/api/v1/notes'] = { get: { operationId: 'Notes_list', responses: {} } };
    writeFileSync(join(api, 'openapi.json'), JSON.stringify(document, null, 2));
    writeFileSync(join(api, '.env'), 'DATABASE_URL=postgresql://app:app@127.0.0.1:54329/app\n');

    const r = add(root, ['accounts']);
    expect(r.conflicts).toEqual([]);
    expect(r.merged).toEqual(expect.arrayContaining(['apps/api/src/app.module.ts']));
    const merged = readFileSync(appModule, 'utf8');
    expect(merged).toContain('NotesModule,');
    expect(merged).toContain('AuthModule,');
    expect(existsSync(join(api, 'src/modules/auth/auth.module.ts'))).toBe(true);
    expect(existsSync(join(api, 'src/modules/notes/notes.module.ts'))).toBe(true);
    // The document: the project's route, and the features'.
    const joined = JSON.parse(readFileSync(join(api, 'openapi.json'), 'utf8')) as {
      paths: object;
    };
    expect(Object.keys(joined.paths)).toEqual(
      expect.arrayContaining(['/api/v1/notes', '/api/v1/auth/login', '/api/v1/health']),
    );
    // The new migrations run after the project's own.
    expect(r.migrations[0]).toBe(`${MIGRATIONS}/20990101000001_roles`);
    // The settings the .env lacked, with fresh secrets; its own kept.
    const env = readFileSync(join(api, '.env'), 'utf8');
    expect(env).toMatch(/^DATABASE_URL=postgresql:\/\/app:app@127\.0\.0\.1:54329\/app$/m);
    expect(env).toMatch(/^JWT_SECRET=.{32,}$/m);
    expect(env).toMatch(/^ENCRYPTION_KEYS=k1:[A-Za-z0-9+/]{43}=$/m);
    expect(r.env).toEqual(expect.arrayContaining(['JWT_SECRET', 'ADMIN_PASSWORD', 'SIGN_UP']));
    expect(r.admin?.email).toBe('admin@example.com');
    expect(env).toContain(`ADMIN_PASSWORD=${r.admin!.password}`);
  }, 300_000);

  it('keeps what package.json says of the project: its AI tools, a script it changed', () => {
    const root = project([]);
    const file = join(root, 'package.json');
    const pkg = JSON.parse(readFileSync(file, 'utf8')) as {
      scripts: Record<string, string>;
      rawasi: Record<string, unknown>;
    };
    pkg.rawasi.ai = ['claude', 'cursor'];
    pkg.scripts.verify = 'pnpm lint';
    writeFileSync(file, JSON.stringify(pkg, null, 2));
    add(root, ['accounts']);
    const after = JSON.parse(readFileSync(file, 'utf8')) as typeof pkg;
    expect(after.rawasi).toMatchObject({ features: ['accounts'], ai: ['claude', 'cursor'] });
    expect(after.scripts.verify).toBe('pnpm lint');
  }, 300_000);

  it('marks the lines both changed, and brings what a feature needs', () => {
    const root = project([]);
    const example = join(root, 'apps/api/.env.example');
    writeFileSync(
      example,
      readFileSync(example, 'utf8').replace(/^APP_NAME=.*$/m, 'APP_NAME=أكمي'),
    );
    const r = add(root, ['organizations']);
    expect(r.added).toEqual(['accounts', 'organizations']);
    expect(r.conflicts).toEqual(['apps/api/.env.example']);
    expect(readFileSync(example, 'utf8')).toMatch(/^<<<<<<< yours$/m);
    expect(existsSync(join(root, 'apps/api/src/modules/organizations'))).toBe(true);
  }, 300_000);

  it('reads the features named, with what they need, and refuses what is not one', () => {
    expect(parseAddFeatures(['CMS', 'accounts'])).toEqual(['accounts', 'cms']);
    expect(() => parseAddFeatures(['shop'])).toThrow(/not a feature/);
    expect(() => parseAddFeatures([])).toThrow(/Name a feature/);
    expect(withNeeds(['billing'])).toEqual(['accounts', 'organizations', 'billing']);
    expect(withNeeds(['cms'])).toEqual(['accounts', 'cms']);
  });

  it('refuses a project made before manifests, and a feature it has', () => {
    const d = mkdtempSync(join(tmpdir(), 'create-add-'));
    dirs.push(d);
    writeFileSync(join(d, 'package.json'), '{ "name": "old" }');
    expect(() => readManifest(d)).toThrow(CreateAppError);
    const root = project(['accounts']);
    expect(() => add(root, ['accounts'])).toThrow(/already/);
  }, 120_000);
});
