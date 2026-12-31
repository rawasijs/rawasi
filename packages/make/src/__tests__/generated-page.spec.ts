import { execFile, execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeModule, makePage, type OpenApi, type PageMade } from '../index';

/**
 * The real check for make:page: modules generated into a copy of the monorepo starter, their
 * OpenAPI exported and their types generated as `pnpm api:types` does, then each module's pages
 * made. The web app, the phone app and the packages they share must then compile, lint, keep
 * Prettier's format and pass their own tests, the generated ones among them. Exporting the API's
 * document boots it, and Prisma connects at boot: it needs MAKE_TEST_DATABASE_URL (no tables).
 */
const TEMPLATE = resolve(__dirname, '../../../../templates/monorepo');
const PLATFORM = resolve(TEMPLATE, '../..');
const DB = process.env.MAKE_TEST_DATABASE_URL;
/** The members whose code a page touches; each gets its own node_modules in the copy. */
const MEMBERS = [
  'packages/api-types',
  'packages/api-client',
  'packages/shared',
  'packages/strings',
  'packages/tokens',
  'apps/web',
  'apps/mobile',
];
/** Tool output and generated files: a new project has none of them. */
const SKIP = new Set([
  'node_modules',
  'dist',
  'generated',
  'coverage',
  'test-results',
  'playwright-report',
  '.expo',
  '.vite',
  '.env',
]);

/** Terminal colour codes (ESC [ … m). */
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
/** Compiled and linted once the pages are in. */
const CHECKED = MEMBERS.filter((m) => m !== 'packages/tokens');
const run = promisify(execFile);

/** Starts what it is given, `size` at a time. */
function pool(size: number) {
  const waiting: (() => void)[] = [];
  let free = size;
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (free > 0) free--;
    else await new Promise<void>((go) => waiting.push(go));
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else free++;
    }
  };
}

describe.skipIf(!DB)('generated pages', () => {
  let project: string;
  const made: Record<string, PageMade> = {};
  /** The finished project's own checks, several at a time; each test waits for its own. */
  const checks = new Map<string, Promise<string>>();

  /**
   * A member's node_modules in the copy: each package linked to the one installed for the starter,
   * the project's own (`@starter/*`) to the copy's, so the apps compile against the new pages.
   */
  const linkModules = (member: string) => {
    const from = join(TEMPLATE, member, 'node_modules');
    const to = join(project, member, 'node_modules');
    mkdirSync(to);
    const link = (src: string, dest: string) => {
      const real = realpathSync(src);
      const own = relative(TEMPLATE, real);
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

  /** The test files under a member's src (the generated ones have to be among them). */
  const testFiles = (member: string): number => {
    const count = (dir: string): number =>
      readdirSync(dir, { withFileTypes: true }).reduce(
        (n, e) =>
          n + (e.isDirectory() ? count(join(dir, e.name)) : /\.test\.tsx?$/.test(e.name) ? 1 : 0),
        0,
      );
    return count(join(project, member, 'src'));
  };

  /** Runs a member's own package.json script, as `pnpm <name>` would; the output on failure. */
  const script = async (member: string, name: string, env: Record<string, string> = {}) => {
    const dir = join(project, member);
    const { scripts } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    try {
      // Jest reports on stderr: both streams, in order.
      const { stdout } = await run('sh', ['-c', `(${scripts[name]!}) 2>&1`], {
        cwd: dir,
        env: {
          ...process.env,
          PATH: `${join(dir, 'node_modules/.bin')}:${process.env.PATH ?? ''}`,
          CI: '1',
          NO_COLOR: '1',
          FORCE_COLOR: '0',
          ...env,
        },
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      });
      return stdout.replace(ANSI, '');
    } catch (e) {
      const { stdout } = e as { stdout?: string };
      throw new Error(`${member}: pnpm ${name} failed\n${stdout ?? ''}`, { cause: e });
    }
  };

  beforeAll(async () => {
    project = join(mkdtempSync(join(tmpdir(), 'make-page-')), 'app');
    cpSync(TEMPLATE, project, { recursive: true, filter: (src) => !SKIP.has(basename(src)) });
    symlinkSync(join(TEMPLATE, 'apps/api/node_modules'), join(project, 'apps/api/node_modules'));
    symlinkSync(join(PLATFORM, 'node_modules'), join(project, 'node_modules'));
    for (const m of MEMBERS) linkModules(m);

    const api = join(project, 'apps/api');
    // Every kind of field, a ref and an enum to filter by; a ref to the seed's places.
    await makeModule({
      root: api,
      resource: 'customers',
      fields: 'name:string phone:mobile? email:string? cityId:ref:cities?',
      now: new Date('2027-03-01T08:00:00Z'),
    });
    await makeModule({
      root: api,
      resource: 'invoices',
      fields:
        'number:string amount:money dueDate:date? isPaid:boolean status:enum:draft|sent|paid customerId:ref:customers notes:text? count:int? sentAt:datetime?',
      now: new Date('2027-03-01T08:00:01Z'),
    });
    // A yes/no filter, one the site shows, and a ref to the starter's own people (their label is a
    // name).
    await makeModule({
      root: api,
      resource: 'tags',
      fields: 'name:string isActive:boolean isPublished:boolean ownerId:ref:users?',
      labelsAr: 'ownerId=المسؤول',
      now: new Date('2027-03-01T08:00:02Z'),
    });
    // Two that people only look at (what a machine writes): with a page for each, and without.
    await makeModule({
      root: api,
      resource: 'readings',
      fields:
        'meterNumber:string value:int? cost:money? isFinal:boolean state:enum:normal|high? readAt:datetime? note:text? customerId:ref:customers?',
      now: new Date('2027-03-01T08:00:03Z'),
    });
    await makeModule({
      root: api,
      resource: 'visits',
      fields: 'phone:mobile visitedOn:date',
      now: new Date('2027-03-01T08:00:04Z'),
    });
    // What `pnpm db:migrate` and `pnpm api:types` do: the client, the document, the types.
    const env = {
      DATABASE_URL: DB!,
      JWT_SECRET: 'make-page-test-secret-0123456789abcdef',
      ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
    };
    execFileSync(join(api, 'node_modules/.bin/prisma'), ['generate'], {
      cwd: api,
      env: { ...process.env, ...env },
      stdio: 'pipe',
    });
    await script('apps/api', 'openapi:export', env);
    const document = join(api, 'openapi.json');
    const doc = JSON.parse(readFileSync(document, 'utf8')) as OpenApi;
    for (const [path, routes] of Object.entries(doc.paths)) {
      if (!/\/(readings|visits)(\/|$)/.test(path)) continue;
      for (const write of ['post', 'patch', 'delete'] as const) delete routes[write];
      if (path.endsWith('/visits/{id}')) delete doc.paths[path];
    }
    writeFileSync(document, JSON.stringify(doc, null, 2));
    await script('packages/api-types', 'generate');

    made.customers = await makePage({
      root: project,
      resource: 'customers',
      labelsAr: 'name=الاسم, phone=الجوال, email=البريد, cityId=المدينة',
    });
    made.invoices = await makePage({
      root: project,
      resource: 'invoices',
      labelAr: 'الفواتير',
      labelsAr: 'number=رقم الفاتورة, status=الحالة, status.draft=مسودة, status.sent=مرسلة',
    });
    made.tags = await makePage({ root: project, resource: 'tags' });
    made.readings = await makePage({ root: project, resource: 'readings' });
    made.visits = await makePage({ root: project, resource: 'visits' });

    const queue = pool(3);
    const start = (member: string, name: string) => {
      const check = queue(() => script(member, name));
      // One that fails before its test waits for it: the test still sees it.
      check.catch(() => undefined);
      checks.set(`${member} ${name}`, check);
    };
    for (const m of ['apps/web', 'apps/mobile', 'packages/shared']) start(m, 'test');
    for (const m of CHECKED) for (const name of ['typecheck', 'lint']) start(m, name);
  });
  afterAll(() => {
    if (project) rmSync(join(project, '..'), { recursive: true, force: true });
  });

  it('writes both apps and their shared parts, and wires them in', () => {
    const files = made.invoices!.written;
    expect(files).toEqual(
      expect.arrayContaining([
        'packages/api-types/src/index.ts',
        'packages/api-client/src/endpoints.ts',
        'packages/shared/src/forms/invoices.ts',
        'packages/shared/src/forms/invoices.test.ts',
        'apps/web/src/features/invoices/InvoicesPage.tsx',
        'apps/web/src/features/invoices/InvoicePage.tsx',
        'apps/web/src/features/invoices/InvoicesPage.test.tsx',
        'apps/mobile/src/app/invoices/index.tsx',
        'apps/mobile/src/app/invoices/form.tsx',
        'apps/mobile/src/hooks/useInvoiceFormData.test.tsx',
      ]),
    );
    for (const f of files) expect(existsSync(join(project, f)), f).toBe(true);
    const read = (f: string) => readFileSync(join(project, f), 'utf8');
    const router = read('apps/web/src/app/router.tsx');
    expect(router).toMatch(
      /records\(\s*'customers'[\s\S]*records\(\s*'invoices'[\s\S]*records\(\s*'tags'[\s\S]*\/\/ rawasi:routes/,
    );
    expect(router).toContain("'InvoicePage'");
    expect(read('apps/mobile/src/app/_layout.tsx')).toContain('name="invoices/form"');
    expect(read('packages/shared/src/index.ts')).toMatch(
      /export \* from '\.\/forms\/customers';\nexport \* from '\.\/forms\/invoices';\nexport \* from '\.\/forms\/tags';\n\/\/ rawasi:forms/,
    );
  });

  it('takes the words given, the catalog title, and names the rest to translate', () => {
    const ar = readFileSync(join(project, 'packages/strings/src/ar.ts'), 'utf8');
    expect(ar).toContain("invoices: 'الفواتير',");
    expect(ar).toContain("number: 'رقم الفاتورة',");
    expect(ar).toContain("sent: 'مرسلة',");
    // And in English from the fields' own names, for whoever reads the admin in it.
    const en = readFileSync(join(project, 'packages/strings/src/en.ts'), 'utf8');
    expect(en).toContain("invoices: 'Invoices',");
    expect(en).toContain("number: 'Number',");
    expect(made.customers!.untranslated).toEqual([]);
    expect(made.invoices!.untranslated).toEqual(
      expect.arrayContaining(['invoices.fields.amount', 'invoices.values.status.paid']),
    );
    expect(made.invoices!.untranslated).not.toContain('invoices.fields.number');
    expect(made.tags!.untranslated).toEqual(
      expect.arrayContaining(['tags.fields.name', 'tags.fields.isActive']),
    );
  });

  it('calls a field the same on the screens and in its files, wherever it was named', () => {
    // Named with the module: the page takes it.
    expect(made.tags!.untranslated).not.toContain('tags.fields.ownerId');
    expect(readFileSync(join(project, 'packages/strings/src/ar.ts'), 'utf8')).toContain(
      "ownerId: 'المسؤول',",
    );
    // Named with the page: the files take it.
    const sheet = 'apps/api/src/modules/invoices/invoices.sheet.ts';
    expect(made.invoices!.written).toContain(sheet);
    expect(made.tags!.written).not.toContain('apps/api/src/modules/tags/tags.sheet.ts');
    const invoices = readFileSync(join(project, sheet), 'utf8');
    expect(invoices).toContain("label: { ar: 'رقم الفاتورة', en: 'Number' }");
    expect(invoices).toContain("{ value: 'sent', label: { ar: 'مرسلة', en: 'Sent' } }");
  });

  it('opens each record on a page of its own, with the filters its list takes', () => {
    const web = (f: string) =>
      readFileSync(join(project, 'apps/web/src/features', f), 'utf8').replace(/\s+/g, ' ');
    const list = web('invoices/InvoicesPage.tsx');
    expect(list).toContain('to="/invoices"');
    expect(list).toContain("kind: 'tabs', key: 'status'");
    expect(list).toContain("kind: 'select', key: 'isPaid'");
    expect(list).toContain("kind: 'lookup', key: 'customerId'");
    const record = web('invoices/InvoicePage.tsx');
    expect(record).toContain('read={api.invoices.get}');
    expect(record).toContain('<Attachments entityType="invoices" entityId={row.id} />');
    // Shown on the site or not, from its row.
    expect(web('tags/TagsPage.tsx')).toContain(
      'save: (id, on) => api.tags.update(id, { isPublished: on })',
    );
  });

  it('gives each list its export, and its import where records are added', () => {
    const list = (f: string) => readFileSync(join(project, 'apps/web/src/features', f), 'utf8');
    expect(list('invoices/InvoicesPage.tsx')).toMatch(/^ {6}imports$/m);
    expect(list('readings/ReadingsPage.tsx')).not.toMatch(/^ {6}imports$/m);
  });

  it('shows what may only be looked at with nothing to type in, or as a list alone', () => {
    const at = (f: string) => join(project, 'apps/web/src/features', f);
    const reading = readFileSync(at('readings/ReadingPage.tsx'), 'utf8');
    expect(reading).toContain('<Facts');
    expect(reading).not.toContain('useRecord');
    expect(readFileSync(at('readings/ReadingsPage.tsx'), 'utf8')).not.toContain('add=');
    expect(existsSync(at('visits/VisitPage.tsx'))).toBe(false);
    expect(readFileSync(at('visits/VisitsPage.tsx'), 'utf8')).not.toContain('to=');
    expect(existsSync(join(project, 'packages/shared/src/forms/readings.ts'))).toBe(false);
  });

  it('reads the refs: a module of the project, the starter’s people, and its places', () => {
    const form = (f: string) => readFileSync(join(project, 'packages/shared/src/forms', f), 'utf8');
    expect(form('invoices.ts')).toContain('customerId');
    const read = (f: string) => readFileSync(join(project, f), 'utf8');
    expect(read('apps/web/src/features/tags/TagPage.tsx')).toContain('resource="members"');
    // A city is picked by its name, on the web and on the phone.
    expect(read('apps/web/src/features/customers/CustomerPage.tsx')).toContain('resource="cities"');
    expect(read('apps/mobile/src/hooks/useCustomerFormData.ts')).toContain("api.lookup('cities'");
  });

  it('refuses a page twice', async () => {
    await expect(makePage({ root: project, resource: 'invoices' })).rejects.toThrow(
      /already exists/,
    );
  });

  it.each(CHECKED)('compiles and lints %s', async (m) => {
    await expect(checks.get(`${m} typecheck`)).resolves.toBeDefined();
    await expect(checks.get(`${m} lint`)).resolves.toBeDefined();
  });

  it('keeps the format Prettier gives it', () => {
    expect(() =>
      execFileSync(join(PLATFORM, 'node_modules/.bin/prettier'), ['--check', '.'], {
        cwd: project,
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  // Each run must count every test file the member has, the generated ones among them.
  it('passes the forms’ own tests', async () => {
    const n = testFiles('packages/shared');
    expect(await checks.get('packages/shared test')).toMatch(
      new RegExp(`Test Files +${n} passed \\(${n}\\)`),
    );
  });

  it('passes the web pages’ tests', async () => {
    const n = testFiles('apps/web');
    expect(await checks.get('apps/web test')).toMatch(
      new RegExp(`Test Files +${n} passed \\(${n}\\)`),
    );
  });

  it('passes the phone forms’ tests', async () => {
    const n = testFiles('apps/mobile');
    expect(await checks.get('apps/mobile test')).toMatch(
      new RegExp(`Test Suites: +${n} passed, ${n} total`),
    );
  });
});
