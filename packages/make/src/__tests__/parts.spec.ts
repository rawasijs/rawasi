import { describe, expect, it } from 'vitest';
import {
  insertBefore,
  MakeError,
  mysqlSearchColumn,
  names,
  parseFields,
  singularize,
} from '../index';
import { migrationSql, prismaModel, repository } from '../render';
import { searchColumn } from '../types';

describe('names', () => {
  it('spells a resource every way the files need', () => {
    expect(names('invoice-items')).toEqual({
      kebab: 'invoice-items',
      camel: 'invoiceItems',
      pascal: 'InvoiceItems',
      constant: 'INVOICE_ITEMS',
      table: 'invoice_items',
      model: 'InvoiceItem',
      modelCamel: 'invoiceItem',
      title: 'Invoice items',
    });
  });

  it('guesses the singular, or takes it', () => {
    expect(['categories', 'boxes', 'branches', 'invoices', 'status'].map(singularize)).toEqual([
      'category',
      'box',
      'branch',
      'invoice',
      'status',
    ]);
    // -ses: classes and statuses lose "es"; leases, houses and cases only "s".
    expect(
      [
        'leases',
        'houses',
        'warehouses',
        'cases',
        'expenses',
        'classes',
        'statuses',
        'buses',
        'addresses',
      ].map(singularize),
    ).toEqual([
      'lease',
      'house',
      'warehouse',
      'case',
      'expense',
      'class',
      'status',
      'bus',
      'address',
    ]);
    expect(names('rent-installments').model).toBe('RentInstallment');
    expect(names('leases').model).toBe('Lease');
    expect(names('people', 'person').model).toBe('Person');
    expect(() => names('people')).toThrow(/--singular/);
  });

  it('refuses names that are not kebab-case', () => {
    for (const bad of ['Invoices', 'invoice_items', '1st', 'a--b'])
      expect(() => names(bad)).toThrow();
  });
});

describe('parseFields', () => {
  it('reads name:type and optional ones', () => {
    expect(parseFields('number:string amount:money, dueDate:date?')).toEqual([
      { name: 'number', column: 'number', type: 'string', optional: false },
      { name: 'amount', column: 'amount', type: 'money', optional: false },
      { name: 'dueDate', column: 'due_date', type: 'date', optional: true },
    ]);
    expect(parseFields(undefined)).toEqual([
      { name: 'name', column: 'name', type: 'string', optional: false, named: true },
    ]);
  });

  it('knows a name by what it is called, or by its type', () => {
    const named = (spec: string) =>
      parseFields(spec)
        .filter((f) => f.named)
        .map((f) => f.name);
    const names = ['name', 'nameAr', 'nameEn', 'fullName', 'customerName', 'companyNameEn'];
    expect(named(names.map((n) => `${n}:string`).join(' '))).toEqual(names);
    expect(named('title:string number:string names:string rename:string nameless:string')).toEqual(
      [],
    );
    // A long text is not a name, whatever it is called.
    expect(named('name:text')).toEqual([]);
    expect(parseFields('driver:name?')).toEqual([
      { name: 'driver', column: 'driver', type: 'string', optional: true, named: true },
    ]);
    expect(() => parseFields('driver:name:ar')).toThrow(/only ref and enum take a value/);
  });

  it('refuses unknown types, reserved, repeated and badly named fields', () => {
    expect(() => parseFields('a:float')).toThrow(/type must be one of/);
    expect(() => parseFields('id:uuid')).toThrow(/added for you/);
    expect(() => parseFields('a:int a:int')).toThrow(/twice/);
    expect(() => parseFields('Due_date:date')).toThrow(/camelCase/);
    expect(() => parseFields('justaname')).toThrow(/name:type/);
  });
});

describe('insertBefore', () => {
  it('adds text on the lines before the marker', () => {
    expect(insertBefore('a\n  // rawasi:x here\nb\n', 'rawasi:x', '  new\n', 'f')).toBe(
      'a\n  new\n  // rawasi:x here\nb\n',
    );
  });
  it('names the file when the marker is gone', () => {
    expect(() => insertBefore('a', 'rawasi:x', 'b', 'src/app.module.ts')).toThrow(MakeError);
  });
});

describe('the generated e2e spec', () => {
  it('changes a plain field, not a reference a project will check', async () => {
    const { e2eSpec } = await import('../render');
    const spec = e2eSpec(names('units'), parseFields('propertyId:uuid label:string'));
    expect(spec).toContain(".send({ label: 'Changed' })");
    expect(spec).not.toMatch(/send\(\{ propertyId:/);
  });

  it('acts in the test organization, and checks that another sees none of it', async () => {
    const { e2eSpec } = await import('../render');
    const spec = e2eSpec(names('units'), parseFields('label:string'), [], undefined, true);
    expect(spec).toContain("admin = await tokenFor(app, prisma, 'admin@example.com');");
    expect(spec).toContain('.set(bearer(admin, null)).expect(400)');
    expect(spec).toContain('.set(bearer(viewer, OTHER_ORGANIZATION_ID)).expect(403)');
    expect(spec).toContain("it('keeps each organization’s records to itself'");
    // Nothing to make: the reset's records are not named.
    expect(spec).toContain('    await resetDatabase(prisma);');
  });
});

describe('ref fields', () => {
  it('reads name:ref:module, optional too', () => {
    expect(parseFields('propertyId:ref:properties managerId:ref:users?')).toEqual([
      {
        name: 'propertyId',
        column: 'property_id',
        type: 'ref',
        optional: false,
        ref: 'properties',
      },
      { name: 'managerId', column: 'manager_id', type: 'ref', optional: true, ref: 'users' },
    ]);
  });

  it('refuses a ref without a module, a value on another type, and a name not ending in Id', () => {
    expect(() => parseFields('propertyId:ref')).toThrow(/needs its module/);
    expect(() => parseFields('name:string:users')).toThrow(/only ref and enum take a value/);
    expect(() => parseFields('property:ref:properties')).toThrow(/ending in Id/);
  });
});

describe('Arabic search', () => {
  const fields = parseFields(
    'title:string code:string? ownerName:string amount:money phone:mobile',
  );
  it('keeps search_text from the text fields, written as Postgres prints it back', () => {
    expect(searchColumn(fields, 'postgresql')).toEqual({
      sql: `TEXT GENERATED ALWAYS AS (rawasi_search_key("title" || ' ' || coalesce("code", '') || ' ' || "owner_name")) STORED`,
      prisma: `@default(dbgenerated("rawasi_search_key(((((title || ' '::text) || COALESCE(code, ''::text)) || ' '::text) || owner_name))")) @map("search_text")`,
    });
    expect(searchColumn(parseFields('amount:money'), 'postgresql')).toBeNull();
  });
  it('keeps it from the same fields on MySQL, which has no function of ours', () => {
    expect(searchColumn(fields, 'mysql')).toEqual({
      sql: mysqlSearchColumn("CONCAT(`title`, ' ', COALESCE(`code`, ''), ' ', `owner_name`)"),
      prisma: '@map("search_text") @db.LongText',
    });
    expect(searchColumn(parseFields('title:string'), 'mysql')?.sql).toBe(
      mysqlSearchColumn('`title`'),
    );
    expect(searchColumn(parseFields('amount:money'), 'mysql')).toBeNull();
  });
  it('puts the column in the table and the model, and searches it with searchKey', () => {
    const n = names('deals');
    expect(migrationSql(n, fields)).toContain(
      `"search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("title" || ' ' || coalesce("code", '') || ' ' || "owner_name")) STORED,`,
    );
    expect(prismaModel(n, fields)).toMatch(
      /searchText +String\? +@default\(dbgenerated\("rawasi_search_key/,
    );
    const texts = parseFields('title:string phone:mobile');
    const repo = repository(n, texts);
    expect(repo).toContain("import { mobileSearchDigits, searchKey } from '@rawasi/shared';");
    expect(repo).toContain('{ searchText: { contains: searchKey(search) } },');
    expect(repo).not.toContain("mode: 'insensitive'");
    // No name in it, so nothing kept or searched by its sound.
    expect(repo + migrationSql(n, texts) + prismaModel(n, texts)).not.toMatch(/sound|nameSearch/);
  });
  it('keeps the names as they sound too, and finds them in either language', () => {
    const n = names('deals');
    const two = parseFields('nameAr:string nameEn:string? title:string phone:mobile');
    expect(searchColumn(two, 'postgresql', 'sound')).toEqual({
      sql: `TEXT GENERATED ALWAYS AS (rawasi_sound_key("name_ar" || ' ' || coalesce("name_en", ''))) STORED`,
      prisma: `@default(dbgenerated("rawasi_sound_key(((name_ar || ' '::text) || COALESCE(name_en, ''::text)))")) @map("sound_text")`,
    });
    expect(searchColumn(two, 'mysql', 'sound')).toEqual({
      sql: mysqlSearchColumn("CONCAT(`name_ar`, ' ', COALESCE(`name_en`, ''))", 'sound'),
      prisma: '@map("sound_text") @db.LongText',
    });
    expect(searchColumn(parseFields('title:string'), 'postgresql', 'sound')).toBeNull();

    const sql = migrationSql(n, fields);
    expect(sql).toContain(
      `"sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("owner_name")) STORED,`,
    );
    // Its function is the project's: made again here, it could leave the older columns behind it.
    expect(sql).not.toContain('FUNCTION rawasi_sound_key');
    expect(prismaModel(n, fields)).toMatch(
      /\n {2}soundText +String\? +@default\(dbgenerated\("rawasi_sound_key\(owner_name\)"\)\) @map\("sound_text"\)\n/,
    );
    const repo = repository(n, fields);
    expect(repo).toContain("import { nameSearch } from '../../database/name-search';");
    expect(repo).toContain("import { mobileSearchDigits } from '@rawasi/shared';");
    expect(repo).toContain('      ...nameSearch(search),\n      ...(digits');
  });
  it('sorts the text columns as Arabic reads, and brings what they need for an older project', () => {
    const sql = migrationSql(names('deals'), fields);
    expect(sql).toContain('"title" TEXT COLLATE rawasi_ar NOT NULL,');
    expect(sql).toContain('"code" TEXT COLLATE rawasi_ar,');
    expect(sql).toContain('CREATE COLLATION IF NOT EXISTS rawasi_ar');
    expect(sql).toContain('CREATE OR REPLACE FUNCTION rawasi_search_key');
    expect(sql.indexOf('CREATE COLLATION')).toBeLessThan(sql.indexOf('CREATE TABLE'));
    expect(migrationSql(names('payments'), parseFields('amount:money'))).not.toContain('COLLATE');
  });
  it('sorts the picker as names are read, by the starter’s helper when the project has it', () => {
    const picker = (spec: string, ordered: boolean) =>
      /orderBy: (\[.*'asc' \}\]),/.exec(
        repository(names('deals'), parseFields(spec), [], false, false, ordered),
      )?.[1];
    expect(picker('title:string', true)).toBe("[...byName('title'), { id: 'asc' }]");
    expect(picker('name:string', true)).toBe("[...byName(), { id: 'asc' }]");
    // A mobile has no search text to sort by, and an older project has no helper.
    expect(picker('phone:mobile', true)).toBe("[{ phone: 'asc' }, { id: 'asc' }]");
    expect(picker('title:string', false)).toBe("[{ title: 'asc' }, { id: 'asc' }]");
    const older = repository(names('deals'), parseFields('title:string'));
    expect(older).not.toContain('database/engine');
  });
});

describe('names longer than the database takes', () => {
  it('are cut as Prisma cuts them, so the schema and the database agree', () => {
    const n = names('rent-installment-payment-reminders');
    const fields = parseFields('organizationIdentifierOfTheOwnerId:uuid');
    const found = (engine: 'postgresql' | 'mysql') =>
      [...migrationSql(n, fields, [], true, engine).matchAll(/["`](\w+_(?:idx|fkey))["`]/g)].map(
        (m) => m[1]!,
      );
    // Checked against `prisma migrate diff`: 63 characters in PostgreSQL, 64 in MySQL.
    expect(found('postgresql')).toContain(
      'rent_installment_payment_reminders_organization_identifier__idx',
    );
    expect(found('mysql')).toContain(
      'rent_installment_payment_reminders_organization_identifier_o_idx',
    );
    expect(Math.max(...found('postgresql').map((name) => name.length))).toBe(63);
    expect(Math.max(...found('mysql').map((name) => name.length))).toBe(64);
  });
});

describe('enum fields', () => {
  it('reads name:enum:a|b|c, optional too', () => {
    expect(parseFields('kind:enum:apartment|shop status:enum:draft|sent|paid?')).toEqual([
      {
        name: 'kind',
        column: 'kind',
        type: 'enum',
        optional: false,
        values: ['apartment', 'shop'],
      },
      {
        name: 'status',
        column: 'status',
        type: 'enum',
        optional: true,
        values: ['draft', 'sent', 'paid'],
      },
    ]);
  });

  it('refuses fewer than two values, capitals, and a value twice', () => {
    expect(() => parseFields('kind:enum:shop')).toThrow(/two or more/);
    expect(() => parseFields('kind:enum')).toThrow(/two or more/);
    expect(() => parseFields('kind:enum:Shop|flat')).toThrow();
    expect(() => parseFields('kind:enum:shop|shop')).toThrow(/listed twice/);
  });
});

describe('test fixtures from the schema', () => {
  const schema = `
model Property {
  id    String @id @default(uuid()) @db.Uuid
  name  String
  notes String?
  units Unit[]
  @@map("properties")
}

model Unit {
  id         String   @id @default(uuid()) @db.Uuid
  propertyId String   @map("property_id") @db.Uuid
  property   Property @relation(fields: [propertyId], references: [id])
  rent       BigInt
  kind       UnitKind
  @@map("units")
}
`;

  it('makes the parents first, once each, with only the required fields', async () => {
    const { fixtures, parseModels } = await import('../schema');
    const models = parseModels(schema.replace('  kind       UnitKind\n', ''));
    const out = fixtures(models, ['Unit', 'Property']);
    expect(out.variables).toEqual(['unitFixture', 'propertyFixture']);
    expect(out.lines).toHaveLength(2);
    expect(out.lines[0]).toMatch(
      /^const propertyFixture = await prisma\.property\.create\(\{ data: \{ name: /,
    );
    expect(out.lines[0]).not.toContain('notes');
    expect(out.lines[1]).toContain('propertyId: propertyFixture.id, rent: 1n');
  });

  it('takes the first value of an enum from the schema', async () => {
    const { fixtures, parseEnums, parseModels } = await import('../schema');
    const withEnum = `${schema}\nenum UnitKind {\n  // the kinds\n  apartment\n  shop\n}\n`;
    const out = fixtures(parseModels(withEnum), ['Unit'], parseEnums(withEnum));
    expect(out.lines[1]).toContain("kind: 'apartment'");
  });

  it('uses the records a test has already: the organization, its people', async () => {
    const { fixtures, parseModels } = await import('../schema');
    const scoped = `
model Organization {
  id   String @id @default(uuid()) @db.Uuid
  name String
  @@map("organizations")
}

model User {
  id    String @id @default(uuid()) @db.Uuid
  email String @unique
  @@map("users")
}

model Property {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  managerId      String       @map("manager_id") @db.Uuid
  manager        User         @relation(fields: [managerId], references: [id])
  name           String
  @@map("properties")
}
`;
    const out = fixtures(
      parseModels(scoped),
      ['Property', 'User'],
      new Map(),
      { Organization: 'reset.other', User: 'reset.users.other' },
      'Elsewhere',
    );
    expect(out.variables).toEqual(['propertyElsewhere', 'reset.users.other']);
    expect(out.lines).toHaveLength(1);
    expect(out.lines[0]).toMatch(
      /^const propertyElsewhere = await prisma\.property\.create\(\{ data: \{ organizationId: reset\.other\.id, managerId: reset\.users\.other\.id, name: /,
    );
  });

  it('says what it cannot build instead of guessing', async () => {
    const { fixtures, parseModels } = await import('../schema');
    expect(() => fixtures(parseModels(schema), ['Unit'])).toThrow(/kind is a UnitKind/);
  });
});

describe('Swagger types', () => {
  it('names every field type, so an optional one (`string | null`) is not read as an object', async () => {
    const { TYPE_SPECS } = await import('../types');
    for (const [type, s] of Object.entries(TYPE_SPECS))
      expect(s.api, type).toMatch(/\btype: (String|Boolean|'integer')/);
  });
});
