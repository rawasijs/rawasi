import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makePage, MakeError, type OpenApi } from '../index';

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

  it('writes the list and its form beside it in a project made before records had their page', async () => {
    const root = project(['apps/mobile', 'apps/web/src/components/records']);
    const made = await makePage({ root, resource: 'invoices' });
    expect(made.written).toContain('apps/web/src/features/invoices/InvoiceForm.tsx');
    expect(made.written).not.toContain('apps/web/src/features/invoices/InvoicePage.tsx');
    const read = (f: string) => readFileSync(join(root, 'apps/web/src', f), 'utf8');
    expect(read('features/invoices/InvoiceForm.tsx')).toContain('@/components/Panel');
    expect(read('app/router.tsx')).toContain("path: 'invoices',");
    expect(read('app/router.tsx')).not.toContain("records('invoices'");
  });

  it('gives a list its three routes in a router without the helper for them', async () => {
    const root = project(['apps/mobile']);
    const router = join(root, 'apps/web/src/app/router.tsx');
    writeFileSync(router, readFileSync(router, 'utf8').replace('const records =', 'const three ='));
    await makePage({ root, resource: 'invoices' });
    for (const path of ['invoices', 'invoices/new', 'invoices/:id'])
      expect(readFileSync(router, 'utf8')).toContain(`path: '${path}',`);
  });

  it('asks for the route a record is read by, and leaves the project as it was', async () => {
    const root = project(['apps/mobile']);
    const file = join(root, 'apps/api/openapi.json');
    const doc = JSON.parse(readFileSync(file, 'utf8')) as OpenApi;
    delete doc.paths['/api/v1/invoices/{id}']!.get;
    writeFileSync(file, JSON.stringify(doc));
    await expect(makePage({ root, resource: 'invoices' })).rejects.toThrow(
      /GET \/api\/v1\/invoices\/\{id\} is missing/,
    );
    expect(existsSync(join(root, 'apps/web/src/features/invoices'))).toBe(false);
  });

  it('refuses a project with neither', async () => {
    const root = project(['apps/web', 'apps/mobile']);
    await expect(makePage({ root, resource: 'invoices' })).rejects.toThrow(MakeError);
    await expect(makePage({ root, resource: 'invoices' })).rejects.toThrow(/neither/);
  });
});
