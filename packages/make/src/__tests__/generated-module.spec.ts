import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeJob, makeModule } from '../index';
import { emptyOf, everyFactory, filled } from './filled';

/**
 * The real check: a module with every field type, generated into a copy of the starter, must
 * compile, lint and pass its own tests. With MAKE_TEST_DATABASE_URL (an empty database) it also
 * migrates, finds no drift between the migration and the model, fills itself with made-up rows (the
 * starter's own tables too: `make:factory` writes each one's) and runs the generated e2e spec.
 */
const STARTER = resolve(__dirname, '../../../../templates/monorepo/apps/api');
const DB = process.env.MAKE_TEST_DATABASE_URL;
const FIELDS =
  'number:string notes:text? quantity:int amount:money dueDate:date paidAt:datetime? isPaid:boolean customerId:uuid? discount:money? startsOn:date?';

/** Terminal colour codes (ESC [ … m). */
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

/** A project as create-app makes it: the API in apps/api, Prettier and its config at the root. */
function copyOfStarter(name: string): string {
  const project = join(mkdtempSync(join(tmpdir(), name)), 'app');
  const root = join(project, 'apps/api');
  const skip = new Set(['node_modules', 'dist', 'generated', 'coverage']);
  cpSync(STARTER, root, { recursive: true, filter: (src) => !skip.has(basename(src)) });
  symlinkSync(join(STARTER, 'node_modules'), join(root, 'node_modules'), 'dir');
  for (const f of ['.prettierrc.json', '.prettierignore'])
    cpSync(join(STARTER, '../..', f), join(project, f));
  symlinkSync(join(STARTER, '../../../../node_modules'), join(project, 'node_modules'), 'dir');
  return root;
}
const removeCopy = (root: string) =>
  rmSync(join(root, '../../..'), { recursive: true, force: true });

describe('a generated module', () => {
  let root: string;
  let relateCustomer: () => void;
  // Colours off and stripped: CI colours its output, and a match on "5 passed" must not depend on it.
  const run = (bin: string, args: string[], env: Record<string, string> = {}) =>
    // Prettier is the monorepo's: its config and ignore file at the root, run from there.
    execFileSync(
      join(root, bin === 'prettier' ? '../../node_modules/.bin' : 'node_modules/.bin', bin),
      args,
      {
        cwd: bin === 'prettier' ? join(root, '../..') : root,
        env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...env },
        encoding: 'utf8',
        stdio: 'pipe',
      },
    ).replace(ANSI, '');

  beforeAll(async () => {
    root = copyOfStarter('make-');
    await everyFactory(root);
    await makeModule({
      root,
      resource: 'invoice-items',
      fields: FIELDS,
      labelAr: 'بنود الفواتير',
      now: new Date('2027-01-02T03:04:05Z'),
    });
    // A second module with no datetime field, made in the same second as the first.
    await makeModule({
      root,
      resource: 'customers',
      fields: 'name:string phone:mobile? isActive:boolean',
      now: new Date('2027-01-02T03:04:05Z'),
    });
    // A chain of real relations: a lease's unit belongs to a property (its e2e spec has to make
    // both), and a lease may name a manager from the starter's own users table.
    await makeModule({
      root,
      resource: 'properties',
      fields: 'name:string city:string owner:name?',
      now: new Date('2027-01-02T03:05:00Z'),
    });
    await makeModule({
      root,
      resource: 'units',
      fields:
        'propertyId:ref:properties label:string kind:enum:apartment|shop|office isCommercial:boolean',
      now: new Date('2027-01-02T03:05:01Z'),
    });
    await makeModule({
      root,
      resource: 'leases',
      fields:
        'unitId:ref:units managerId:ref:users? startDate:date rent:money status:enum:draft|active|ended?',
      now: new Date('2027-01-02T03:05:02Z'),
    });
    // A module pointing at itself (a tree), and one pointing twice at the starter's users: both
    // need named relations in Prisma.
    await makeModule({
      root,
      resource: 'categories',
      fields: 'name:string parentId:ref:categories?',
      now: new Date('2027-01-02T03:05:03Z'),
    });
    await makeModule({
      root,
      resource: 'tasks',
      fields: 'title:string openedById:ref:users assigneeId:ref:users? categoryId:ref:categories?',
      now: new Date('2027-01-02T03:05:04Z'),
    });
    // One pointing at the starter's own places: its spec makes the city, and what the city is in.
    await makeModule({
      root,
      resource: 'branches',
      fields: 'name:string cityId:ref:cities street:string openedOn:date',
      now: new Date('2027-01-02T03:05:05Z'),
    });
    await makeJob({
      root,
      name: 'send-receipt',
      module: 'invoice-items',
      data: 'itemId:uuid amount:money note:string?',
    });
    await makeJob({ root, name: 'release-deposits', module: 'invoice-items', cron: '0 * * * *' });
    // What a project does next: turn a uuid field into a real relation (the generated code must
    // still compile). The foreign key's own migration is the project's, so the e2e run below
    // checks drift before this edit.
    relateCustomer = () => {
      const schemaPath = join(root, 'prisma/schema.prisma');
      const schema = readFileSync(schemaPath, 'utf8')
        .replace(
          /(\n {2}customerId +String\? +@map\("customer_id"\) @db\.Uuid)/,
          '$1\n  customer   Customer? @relation(fields: [customerId], references: [id])',
        )
        .replace(/(model Customer \{\n)/, '$1  invoiceItems InvoiceItem[]\n');
      writeFileSync(schemaPath, schema);
      run('prisma', ['generate'], { DATABASE_URL: DB ?? 'postgresql://x@localhost/x' });
    };
    run('prisma', ['generate'], { DATABASE_URL: DB ?? 'postgresql://x@localhost/x' });
  });
  afterAll(() => removeCopy(root));

  it('registers the module and its permissions', () => {
    expect(readFileSync(join(root, 'src/app.module.ts'), 'utf8')).toMatch(
      /InvoiceItemsModule,\n\s+CustomersModule,\n\s+PropertiesModule,\n\s+UnitsModule,\n\s+LeasesModule,\n\s+CategoriesModule,\n\s+TasksModule,\n\s+BranchesModule,\n\s+\/\/ rawasi:modules/,
    );
    const perms = readFileSync(join(root, 'src/common/permissions.ts'), 'utf8');
    expect(perms).toContain("resource: 'invoice-items'");
    expect(perms).toContain("label: { ar: 'بنود الفواتير', en: 'Invoice items' }");
    expect(perms).toContain("delete: 'invoice-items:delete'");
    expect(
      readFileSync(
        join(root, 'prisma/migrations/20270102030405_invoice_items/migration.sql'),
        'utf8',
      ),
    ).toContain('CREATE TABLE "invoice_items"');
  });

  it('gives each migration a later time than the last, even in the same second', () => {
    const dirs = readdirSync(join(root, 'prisma/migrations')).filter((d) => /^\d{14}_/.test(d));
    expect(dirs.slice(-8, -6)).toEqual([
      '20270102030405_invoice_items',
      '20270102030406_customers',
    ]);
  });

  it('adds jobs: registered in the module, the scheduled one in schedules.ts', () => {
    const mod = readFileSync(
      join(root, 'src/modules/invoice-items/invoice-items.module.ts'),
      'utf8',
    );
    expect(mod).toMatch(/providers: \[\s+ReleaseDepositsHandler,\s+SendReceiptHandler,/);
    const schedules = readFileSync(join(root, 'src/jobs/schedules.ts'), 'utf8');
    expect(schedules).toContain("{ job: RELEASE_DEPOSITS, cron: '0 * * * *' }");
    expect(schedules).not.toContain('SEND_RECEIPT');
  });

  it('refuses a job twice, in a missing module, or with a bad cron', async () => {
    await expect(makeJob({ root, name: 'send-receipt', module: 'invoice-items' })).rejects.toThrow(
      /already exists/,
    );
    await expect(makeJob({ root, name: 'x', module: 'nope' })).rejects.toThrow(
      /make the module first/,
    );
    await expect(
      makeJob({ root, name: 'y', module: 'invoice-items', cron: 'every day' }),
    ).rejects.toThrow(/not a cron/);
    await expect(
      makeJob({ root, name: 'z', module: 'invoice-items', data: 'at:datetime' }),
    ).rejects.toThrow(/JSON/);
    await expect(
      makeJob({ root, name: 'w', module: 'invoice-items', data: 'id2:uuid', cron: '0 3 * * *' }),
    ).rejects.toThrow(/no payload/);
    await expect(
      makeJob({ root, name: 'v', module: 'invoice-items', data: 'phone:mobile' }),
    ).rejects.toThrow(/never personal data/);
    await expect(
      makeJob({ root, name: 'u', module: 'invoice-items', data: 'unitId:ref:units' }),
    ).rejects.toThrow(/use uuid/);
  });

  it('refuses to make it twice', async () => {
    await expect(makeModule({ root, resource: 'invoice-items', now: new Date(0) })).rejects.toThrow(
      /already exists/,
    );
  });

  it('compiles and lints', () => {
    expect(() => run('tsc', ['--noEmit'])).not.toThrow();
    expect(() => run('eslint', ['src', 'test', 'prisma'])).not.toThrow();
    expect(() =>
      run('prettier', ['--check', 'apps/api/src', 'apps/api/test', 'apps/api/prisma/demo']),
    ).not.toThrow();
  });

  it('gives each module its made-up rows, in the order they were made', () => {
    const index = readFileSync(join(root, 'prisma/demo/index.ts'), 'utf8');
    const inOrder = ['InvoiceItems', 'Customers', 'Properties', 'Units', 'Leases', 'Categories'];
    const calls = [...inOrder, 'Tasks', 'Branches'].map((m) => `await demo${m}\\(demo\\);\\s+`);
    expect(index).toMatch(new RegExp(`${calls.join('')}// rawasi:demo-parts`));
    expect(index).toMatch(
      /import \{ demoBranches \} from '\.\/modules\/branches';\n\/\/ rawasi:demo-imports/,
    );
    // Each field by its name and type, each ref one of the organization's own.
    const rows = (m: string) => readFileSync(join(root, `prisma/demo/modules/${m}.ts`), 'utf8');
    expect(rows('customers')).toContain('export const customerFactory = () =>');
    expect(rows('customers')).toContain('name: person.name,');
    expect(rows('customers')).toContain('phone: faker.maybe(() => person.mobile),');
    expect(rows('leases')).toContain('status: faker.maybe(() => faker.pick(LEASE_STATUS_VALUES)),');
    expect(rows('leases')).toMatch(/prisma\.unit\.findMany\(\{\s+where: \{ organizationId \}/);
    expect(rows('branches')).toContain('name: `فرع ${city.name}`,');
    expect(rows('branches')).toContain('cityId: city.id,');
  });

  it('passes its own service spec', () => {
    const out = run('vitest', ['run', '--project', 'unit', 'src/modules/invoice-items']);
    // The list, the picker, the export, create, update, 404s, delete, foreign keys, a missing ref
    // the activity log (the starter has it: each change is recorded) and the webhooks.
    expect(out).toMatch(/14 passed/);
  });

  it('keeps every record in its organization: the column, its key, its index, every query', () => {
    const schema = readFileSync(join(root, 'prisma/schema.prisma'), 'utf8');
    expect(schema).toMatch(
      /model InvoiceItem \{[\s\S]*?\n {2}organization +Organization +@relation\(fields: \[organizationId\], references: \[id\], onDelete: Cascade\)[\s\S]*?@@index\(\[organizationId, createdAt\]\)/,
    );
    expect(schema).toMatch(/model Organization \{[\s\S]*?\n {2}invoiceItems +InvoiceItem\[\]/);
    const sql = readFileSync(
      join(root, 'prisma/migrations/20270102030405_invoice_items/migration.sql'),
      'utf8',
    );
    expect(sql).toContain('"organization_id" UUID NOT NULL,');
    expect(sql).toContain(
      'CREATE INDEX "invoice_items_organization_id_created_at_idx" ON "invoice_items"("organization_id", "created_at");',
    );
    expect(sql).toContain(
      'FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE',
    );
    const repo = (m: string) =>
      readFileSync(join(root, `src/modules/${m}/${m}.repository.ts`), 'utf8');
    expect(repo('invoice-items')).toContain('findFirst({ where: { id, organizationId } })');
    expect(repo('invoice-items')).toContain('where: { id, organizationId }, data: toUpdate(data)');
    // A unit of the lease must be the organization's own; its manager, one of its members.
    expect(repo('leases')).toContain('db.unit.count({ where: { id, organizationId } })');
    expect(repo('leases')).toContain(
      'db.membership.count({ where: { organizationId, userId: id } })',
    );
    expect(readFileSync(join(root, 'src/modules/leases/leases.controller.ts'), 'utf8')).toContain(
      '@OrganizationId() organizationId: string',
    );
    // Each spec tries a record of the other organization: a unit, a person, a parent category.
    const e2e = (m: string) => readFileSync(join(root, `test/e2e/${m}.e2e-spec.ts`), 'utf8');
    expect(e2e('leases')).toContain("it('refuses a unitId of another organization'");
    expect(e2e('leases')).toContain('organizationId: reset.other.id');
    expect(e2e('tasks')).toContain('elsewhere = reset.users.other.id;');
    expect(e2e('categories')).toContain('// Never to one of another organization.');
    expect(e2e('invoice-items')).toContain("it('keeps each organization’s records to itself'");
  });

  it('gives each module its sheet: what its files are called and where each name is looked for', () => {
    const sheet = (m: string) => readFileSync(join(root, `src/modules/${m}/${m}.sheet.ts`), 'utf8');
    expect(sheet('leases')).toContain(
      "ref: { table: 'units', by: ['label'], scope: 'organization' }",
    );
    expect(sheet('leases')).toContain(
      "ref: { table: 'users', by: ['name', 'email'], scope: 'member' }",
    );
    expect(sheet('categories')).toContain(
      "ref: { table: 'categories', by: ['name'], scope: 'organization' }",
    );
    expect(sheet('units')).toContain("enumType: 'UnitKind'");
    const module = readFileSync(
      join(root, 'src/modules/invoice-items/invoice-items.module.ts'),
      'utf8',
    );
    expect(module).toContain('sheetProvider(INVOICE_ITEMS_SHEET)');
  });

  it('keeps the names as they sound, and has a test find one in the other language', () => {
    const read = (path: string) => readFileSync(join(root, path), 'utf8');
    expect(read('prisma/migrations/20270102030500_properties/migration.sql')).toContain(
      `"sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("name" || ' ' || coalesce("owner", ''))) STORED,`,
    );
    expect(read('src/modules/properties/properties.repository.ts')).toContain(
      'OR: [...nameSearch(search)]',
    );
    expect(read('test/e2e/properties.e2e-spec.ts')).toContain(
      "it('finds a name written in the other language'",
    );
    // A unit has a label, not a name.
    expect(read('src/modules/units/units.repository.ts')).toContain('searchKey(search)');
    expect(read('test/e2e/units.e2e-spec.ts')).not.toContain('the other language');
  });

  it('refuses the organization as a field, and a ref to an organization', async () => {
    await expect(
      makeModule({ root, resource: 'notes', fields: 'organizationId:uuid', now: new Date(0) }),
    ).rejects.toThrow(/added for you/);
    await expect(
      makeModule({
        root,
        resource: 'partners',
        fields: 'partnerId:ref:organizations',
        now: new Date(0),
      }),
    ).rejects.toThrow(/belongs to its organization/);
  });

  it('relates refs both ways in the schema, with foreign keys in the migrations', () => {
    const schema = readFileSync(join(root, 'prisma/schema.prisma'), 'utf8');
    expect(schema).toMatch(
      /property +Property +@relation\(fields: \[propertyId\], references: \[id\], onDelete: Restrict\)/,
    );
    expect(schema).toMatch(/manager +User\? +@relation\(fields: \[managerId\]/);
    expect(schema).toMatch(/model Property \{[\s\S]*?\n {2}units +Unit\[\]/);
    expect(schema).toMatch(/model User \{[\s\S]*?\n {2}leases +Lease\[\]/);
    const sql = readFileSync(
      join(root, 'prisma/migrations/20270102030502_leases/migration.sql'),
      'utf8',
    );
    expect(sql).toContain('FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE RESTRICT');
    expect(sql).toContain('FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE RESTRICT');
  });

  it('makes enums: a Postgres type, the values in the module, checked on input', () => {
    const sql = readFileSync(
      join(root, 'prisma/migrations/20270102030501_units/migration.sql'),
      'utf8',
    );
    expect(sql).toContain(`CREATE TYPE "UnitKind" AS ENUM ('apartment', 'shop', 'office');`);
    expect(sql).toContain('"kind" "UnitKind" NOT NULL');
    expect(readFileSync(join(root, 'src/modules/units/units.enums.ts'), 'utf8')).toContain(
      "export const UNIT_KIND_VALUES = ['apartment', 'shop', 'office'] as const;",
    );
    const dto = readFileSync(join(root, 'src/modules/units/dto/create-unit.dto.ts'), 'utf8');
    expect(dto).toContain('@IsIn(UNIT_KIND_VALUES)');
    // The lease spec builds a unit, and a unit needs a kind: the fixture takes the first value.
    expect(readFileSync(join(root, 'test/e2e/leases.e2e-spec.ts'), 'utf8')).toContain(
      "kind: 'apartment'",
    );
  });

  it('names the relations a module pointing at itself, or twice at one model, needs', () => {
    const schema = readFileSync(join(root, 'prisma/schema.prisma'), 'utf8');
    expect(schema).toMatch(
      /parent +Category\? +@relation\("CategoryParent", fields: \[parentId\], references: \[id\], onDelete: Restrict\)/,
    );
    expect(schema).toMatch(
      /model Category \{[\s\S]*?\n {2}categoriesByParent +Category\[\] +@relation\("CategoryParent"\)/,
    );
    expect(schema).toMatch(/openedBy +User +@relation\("TaskOpenedBy", fields: \[openedById\]/);
    expect(schema).toMatch(
      /model User \{[\s\S]*?\n {2}tasksByOpenedBy +Task\[\] +@relation\("TaskOpenedBy"\)/,
    );
    expect(schema).toMatch(
      /model User \{[\s\S]*?\n {2}tasksByAssignee +Task\[\] +@relation\("TaskAssignee"\)/,
    );
    // One ref to categories: no name needed.
    expect(schema).toMatch(/model Category \{[\s\S]*?\n {2}tasks +Task\[\]\n/);
  });

  it('refuses a required ref to its own module', async () => {
    await expect(
      makeModule({ root, resource: 'folders', fields: 'parentId:ref:folders', now: new Date(0) }),
    ).rejects.toThrow(/must be optional/);
  });

  it('refuses a ref to a module that does not exist yet', async () => {
    await expect(
      makeModule({ root, resource: 'tickets', fields: 'unitId:ref:rooms', now: new Date(0) }),
    ).rejects.toThrow(/make that module first/);
  });

  it.runIf(DB)('migrates without drift and passes its e2e spec', () => {
    const env = { DATABASE_URL: DB!, APP_TEMPLATE_DATABASE_URL: DB! };
    // A fresh, empty schema in the throwaway database, then every migration.
    execFileSync(
      join(root, 'node_modules/.bin/prisma'),
      ['db', 'execute', '--stdin', '--url', DB!],
      {
        cwd: root,
        input: 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;',
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );
    run('prisma', ['migrate', 'deploy'], env);
    // No difference between what the migrations built and what the schema describes.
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
    // A page and more of each in every organization; one of a kind, fewer.
    const rows = filled(root, DB!);
    const every = (count: number) => count * rows.Organization!;
    expect(rows.Organization).toBeGreaterThan(5);
    expect(rows).toMatchObject({
      InvoiceItem: every(25),
      Customer: every(25),
      Property: every(25),
      Unit: every(25),
      Lease: every(25),
      Task: every(25),
      Category: every(8),
      Branch: every(8),
    });
    expect(emptyOf(rows)).toEqual([]);
    const out = run(
      'vitest',
      [
        'run',
        '--project',
        'e2e',
        ...[
          'invoice-items',
          'customers',
          'properties',
          'units',
          'leases',
          'categories',
          'tasks',
          'branches',
          // The starter's own: with every module's rows, a second run adds nothing; and odd input to
          // any of their routes is refused, never a 500.
          'demo',
          'odd-input',
        ].map((m) => `test/e2e/${m}.e2e-spec.ts`),
      ],
      env,
    );
    expect(out).toMatch(/Test Files {2}10 passed/);
    expect(out).not.toMatch(/failed/);
  });

  // Last: it changes the schema the e2e run above migrated.
  it('still compiles once a uuid field becomes a relation', () => {
    relateCustomer();
    expect(() => run('tsc', ['--noEmit'])).not.toThrow();
  });
});

describe('a module in a project from before names were found by their sound', () => {
  let root: string;
  beforeAll(() => {
    root = copyOfStarter('make-older-');
    rmSync(join(root, 'src/database/name-search.ts'));
  });
  afterAll(() => removeCopy(root));

  it('searches a name as any other text: it has no function to keep the sound by', async () => {
    const now = new Date('2027-01-02T03:04:05Z');
    await makeModule({ root, resource: 'drivers', fields: 'name:string guardian:name?', now });
    const read = (path: string) => readFileSync(join(root, path), 'utf8');
    const repository = read('src/modules/drivers/drivers.repository.ts');
    expect(repository).toContain('{ searchText: { contains: searchKey(search) } }');
    const model = /model Driver \{[\s\S]*?\n\}/.exec(read('prisma/schema.prisma'))![0];
    expect(model).toMatch(/\n {2}guardian +String\?\n/);
    const written = [
      ...[repository, model, read('test/e2e/drivers.e2e-spec.ts')],
      read('prisma/migrations/20270102030405_drivers/migration.sql'),
    ];
    expect(written.join('\n')).not.toMatch(/sound|nameSearch|other language/i);
  });
});
