import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { vendor, vendorOff, workspaceMembers } from '../index';

/** This repo, built (verify builds before it tests). */
const PLATFORM = resolve(__dirname, '../../../..');
const version = (
  JSON.parse(readFileSync(join(PLATFORM, 'packages/shared/package.json'), 'utf8')) as {
    version: string;
  }
).version;

describe('rawasi vendor', () => {
  let root: string;
  const pkg = () =>
    JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
      pnpm?: { overrides?: Record<string, string> };
    };

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'vendor-'));
    mkdirSync(join(root, 'vendor'));
    writeFileSync(join(root, 'vendor/rawasi-shared-0.0.1.tgz'), 'old');
    writeFileSync(join(root, 'vendor/keep-me.txt'), 'not ours');
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        name: 'p',
        version: '1.0.0',
        dependencies: { '@rawasi/nest-auth': '^0.1.0', zod: '^4.0.0' },
        pnpm: { overrides: { 'effect@<3.22.1': '^3.22.1' } },
      }),
    );
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('packs a package and everything it needs, and points pnpm at the files', () => {
    const files = vendor({ root, from: PLATFORM });
    const expected = ['nest-auth', 'nest-common', 'server', 'shared'].map(
      (n) => `rawasi-${n}-${version}.tgz`,
    );
    expect(files).toEqual(expected);
    expect(readdirSync(join(root, 'vendor')).sort()).toEqual([...expected, 'keep-me.txt'].sort());
    const p = pkg();
    expect(p.pnpm?.overrides).toEqual({
      'effect@<3.22.1': '^3.22.1',
      ...Object.fromEntries(
        expected.map((f) => [
          `@rawasi/${f.slice('rawasi-'.length, -`-${version}.tgz`.length)}`,
          `file:./vendor/${f}`,
        ]),
      ),
    });
    expect(p.dependencies).toEqual({ '@rawasi/nest-auth': `^${version}`, zod: '^4.0.0' });
  });

  it('goes back to the registry', () => {
    vendorOff(root);
    expect(pkg().pnpm?.overrides).toEqual({ 'effect@<3.22.1': '^3.22.1' });
    expect(readdirSync(join(root, 'vendor'))).toEqual(['keep-me.txt']);
  });

  it('refuses a folder that is not the platform', () => {
    expect(() => vendor({ root, from: root })).toThrow(/not a checkout/);
    expect(existsSync(join(root, 'package.json'))).toBe(true);
  });
});

describe('rawasi vendor in a workspace', () => {
  let root: string;
  const json = (path: string) =>
    JSON.parse(readFileSync(join(root, path), 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      pnpm?: { overrides?: Record<string, string> };
    };
  const write = (path: string, value: object) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), JSON.stringify(value));
  };

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'vendor-ws-'));
    writeFileSync(
      join(root, 'pnpm-workspace.yaml'),
      "packages:\n  - 'web'\n  - \"apps/*\" # the consoles\n  - '!apps/old'\nonlyBuiltDependencies:\n  - esbuild\n",
    );
    write('package.json', {
      name: 'api',
      version: '1.0.0',
      dependencies: { '@rawasi/shared': '^0.1.0' },
    });
    write('web/package.json', { name: 'web', dependencies: { '@rawasi/http': '^0.1.0' } });
    write('apps/admin/package.json', {
      name: 'admin',
      devDependencies: { '@rawasi/react-hooks': '^0.1.0' },
    });
    mkdirSync(join(root, 'apps/notes'));
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('finds the members: plain paths and one level of a folder', () => {
    expect(workspaceMembers(root)).toEqual([join(root, 'apps/admin'), join(root, 'web')]);
    expect(workspaceMembers(join(root, 'web'))).toEqual([]);
  });

  it('packs every member’s packages, points the root at them and pins each member', () => {
    const files = vendor({ root, from: PLATFORM });
    expect(files).toEqual(
      ['http', 'react-hooks', 'shared'].map((n) => `rawasi-${n}-${version}.tgz`),
    );
    expect(Object.keys(json('package.json').pnpm?.overrides ?? {}).sort()).toEqual([
      '@rawasi/http',
      '@rawasi/react-hooks',
      '@rawasi/shared',
    ]);
    expect(json('web/package.json').dependencies).toEqual({ '@rawasi/http': `^${version}` });
    expect(json('apps/admin/package.json').devDependencies).toEqual({
      '@rawasi/react-hooks': `^${version}`,
    });
    expect(json('web/package.json').pnpm).toBeUndefined();
  });
});
