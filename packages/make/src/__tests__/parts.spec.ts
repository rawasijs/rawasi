import { describe, expect, it } from 'vitest';
import { insertBefore, MakeError, names, parseFields, singularize } from '../index';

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
      { name: 'name', column: 'name', type: 'string', optional: false },
    ]);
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
