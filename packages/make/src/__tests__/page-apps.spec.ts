import { cpSync, existsSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makePage, MakeError } from '../index';

/**
 * A project made with some of the apps (`create-rawasi --apps api,web`) gets the pages of the
 * ones it has, and nothing written into a folder it does not have. Offline: the starter's files
 * and a document cut from a project with make:module invoices.
 */
const STARTER = resolve(__dirname, '../../../../templates/monorepo');
const DOC = join(__dirname, 'fixtures-page-openapi.json');
const SKIP = new Set(['node_modules', 'dist', 'coverage', '.expo', 'test-results', 'generated']);

describe('makePage in a project without one of the apps', () => {
  const dirs: string[] = [];
  const project = (without: string[]) => {
    const root = mkdtempSync(join(tmpdir(), 'make-page-apps-'));
    dirs.push(root);
    cpSync(STARTER, root, { recursive: true, filter: (src) => !SKIP.has(basename(src)) });
    cpSync(DOC, join(root, 'apps/api/openapi.json'));
    for (const w of without) rmSync(join(root, w), { recursive: true, force: true });
    return root;
  };
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it('writes the web page only, when there is no phone app', async () => {
    const root = project(['apps/mobile']);
    const made = await makePage({ root, resource: 'invoices' });
    expect(made.written.some((f) => f.startsWith('apps/web/src/features/invoices/'))).toBe(true);
    expect(made.written.some((f) => f.startsWith('apps/mobile/'))).toBe(false);
    expect(made.written).toContain('packages/api-client/src/endpoints.ts');
    expect(existsSync(join(root, 'apps/mobile'))).toBe(false);
    expect(readFileSync(join(root, 'apps/web/src/app/router.tsx'), 'utf8')).toContain('invoices');
    expect(readFileSync(join(root, 'apps/web/src/layout/links.ts'), 'utf8')).toContain(
      "to: '/invoices'",
    );
  });

  it('writes the phone screens only, when there is no web app', async () => {
    const root = project(['apps/web']);
    const made = await makePage({ root, resource: 'invoices' });
    expect(made.written).toContain('apps/mobile/src/app/invoices/index.tsx');
    expect(made.written.some((f) => f.startsWith('apps/web/'))).toBe(false);
    expect(existsSync(join(root, 'apps/web'))).toBe(false);
  });

  it('links the page from Sidebar.tsx in a project made before the menu had its own file', async () => {
    const root = project(['apps/mobile']);
    const layout = join(root, 'apps/web/src/layout');
    renameSync(join(layout, 'links.ts'), join(layout, 'Sidebar.tsx'));
    const made = await makePage({ root, resource: 'invoices' });
    expect(made.written).toContain('apps/web/src/layout/Sidebar.tsx');
    expect(made.written).not.toContain('apps/web/src/layout/links.ts');
    expect(readFileSync(join(layout, 'Sidebar.tsx'), 'utf8')).toContain("to: '/invoices'");
  });

  it('refuses a project with neither', async () => {
    const root = project(['apps/web', 'apps/mobile']);
    await expect(makePage({ root, resource: 'invoices' })).rejects.toThrow(MakeError);
    await expect(makePage({ root, resource: 'invoices' })).rejects.toThrow(/neither/);
  });
});
