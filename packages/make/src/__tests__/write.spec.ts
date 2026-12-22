import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { addCommand, makeModule, makePage, removeModule, useCommand } from '../index';
import { MakeError, NO_ACCOUNTS, requireAccounts, writeAll } from '../write';

describe('writeAll', () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
  const project = () => {
    // Inside this package, so Prettier resolves from the project as it would in a real one.
    const d = mkdtempSync(join(resolve(__dirname, '../..'), '.write-test-'));
    dirs.push(d);
    writeFileSync(join(d, 'package.json'), '{}');
    return d;
  };

  it('formats TypeScript with the project’s Prettier and writes every file', async () => {
    const d = project();
    writeFileSync(join(d, '.prettierrc.json'), JSON.stringify({ singleQuote: true }));
    await writeAll(d, { 'src/a.ts': 'const a = "x"', 'b.sql': 'SELECT 1;' });
    expect(readFileSync(join(d, 'src/a.ts'), 'utf8')).toBe("const a = 'x';\n");
    expect(readFileSync(join(d, 'b.sql'), 'utf8')).toBe('SELECT 1;');
  });

  it('writes nothing when one file cannot be formatted', async () => {
    const d = project();
    await expect(
      writeAll(d, { 'src/ok.ts': 'export const ok = 1;', 'src/broken.ts': 'export const = ;' }),
    ).rejects.toThrow();
    expect(existsSync(join(d, 'src'))).toBe(false);
  });
});

describe('a project without accounts (its structure only)', () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
  /** An API with its module but no permission catalog, as create-rawasi makes it without accounts. */
  const structureOnly = () => {
    const d = mkdtempSync(join(resolve(__dirname, '../..'), '.no-accounts-'));
    dirs.push(d);
    mkdirSync(join(d, 'apps/api/src'), { recursive: true });
    writeFileSync(join(d, 'apps/api/src/app.module.ts'), 'export class AppModule {}\n');
    return d;
  };

  it('refuses make:module, remove:module and make:page: their routes need accounts', async () => {
    const d = structureOnly();
    const api = join(d, 'apps/api');
    await expect(
      makeModule({ root: api, resource: 'invoices', fields: 'number:string', now: new Date() }),
    ).rejects.toThrow(NO_ACCOUNTS);
    await expect(
      removeModule({ root: api, resource: 'invoices', now: new Date() }),
    ).rejects.toThrow(NO_ACCOUNTS);
    mkdirSync(join(d, 'apps/web'));
    await expect(makePage({ root: d, resource: 'invoices' })).rejects.toThrow(NO_ACCOUNTS);
    expect(() => requireAccounts(api)).toThrow(MakeError);
  });

  it('lets them run once the project has accounts', () => {
    const d = structureOnly();
    mkdirSync(join(d, 'apps/api/src/common'));
    writeFileSync(join(d, 'apps/api/src/common/permissions.ts'), 'export {};\n');
    expect(() => requireAccounts(join(d, 'apps/api'))).not.toThrow();
  });
});

describe('rawasi add and rawasi db use', () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
  const project = (manifest?: object) => {
    const d = mkdtempSync(join(resolve(__dirname, '../..'), '.add-test-'));
    dirs.push(d);
    writeFileSync(join(d, 'package.json'), JSON.stringify({ name: 'acme', rawasi: manifest }));
    return d;
  };

  it('runs the create-rawasi the project was made with, from the registry or a checkout', () => {
    const d = project({ version: '0.23.0', features: [] });
    expect(addCommand(d, ['accounts'])).toEqual({
      command: 'pnpm',
      args: ['dlx', 'create-rawasi@0.23.0', 'add', 'accounts', '--dir', d],
    });
    const checkout = resolve(__dirname, '../../../..');
    const cli = join(checkout, 'packages/create-app/dist/cli.js');
    if (existsSync(cli))
      expect(addCommand(d, ['cms'], { from: checkout, yes: true }).args).toEqual([
        cli,
        'add',
        'cms',
        '--dir',
        d,
        '--yes',
      ]);
  });

  it('refuses a project made before manifests, and an empty list', () => {
    expect(() => addCommand(project(), ['accounts'])).toThrow(/older create-rawasi/);
    expect(() => addCommand(project({ version: '1.0.0' }), [])).toThrow(/Name a feature/);
  });

  it('moves the project with the same create-rawasi, saying where the database runs', () => {
    const d = project({ version: '1.2.3', engine: 'postgresql' });
    expect(useCommand(d, 'mysql')).toEqual({
      command: 'pnpm',
      args: ['dlx', 'create-rawasi@1.2.3', 'use', 'mysql', '--dir', d],
    });
    const databaseUrl = 'mysql://me@db/acme';
    expect(useCommand(d, 'mariadb', { db: 'local', databaseUrl, yes: true }).args.slice(3)).toEqual(
      ['mariadb', '--dir', d, '--db', 'local', '--database-url', databaseUrl, '--yes'],
    );
  });

  it('refuses to move one made before there was a choice: its create-rawasi would make another', () => {
    const d = project({ version: '0.32.1' });
    expect(() => useCommand(d, 'mysql')).toThrow(/0\.32\.1.*PostgreSQL alone/);
    expect(() => useCommand(d, undefined)).toThrow(/mysql or mariadb/);
  });
});
