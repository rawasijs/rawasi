import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { describeResource, MakeError, parseLabels, refTargets, type OpenApi } from '../index';

/** Cut from the document of a project with make:module customers and invoices. */
const DOC = JSON.parse(
  readFileSync(join(__dirname, 'fixtures-page-openapi.json'), 'utf8'),
) as OpenApi;
const clone = () => JSON.parse(JSON.stringify(DOC)) as OpenApi;

describe('describeResource', () => {
  it('reads each field’s kind, and whether it may be left out', () => {
    const spec = describeResource(DOC, 'invoices');
    expect(spec.fields).toEqual([
      { name: 'number', kind: 'string', optional: false, nullable: false },
      { name: 'amount', kind: 'money', optional: false, nullable: false },
      { name: 'dueDate', kind: 'date', optional: true, nullable: true },
      { name: 'isPaid', kind: 'boolean', optional: false, nullable: false },
      {
        name: 'status',
        kind: 'enum',
        optional: false,
        nullable: false,
        values: ['draft', 'sent', 'paid'],
      },
      {
        name: 'customerId',
        kind: 'ref',
        optional: false,
        nullable: false,
        ref: { resource: 'customers', labelKey: 'label' },
      },
      { name: 'notes', kind: 'text', optional: true, nullable: true },
      { name: 'count', kind: 'int', optional: true, nullable: true },
      { name: 'sentAt', kind: 'datetime', optional: true, nullable: true },
    ]);
    expect(describeResource(DOC, 'customers').fields.map((f) => [f.name, f.kind])).toEqual([
      ['name', 'string'],
      ['phone', 'mobile'],
      ['email', 'string'],
    ]);
  });

  it('names a row by its first short text, and shows four plain columns beside it', () => {
    const spec = describeResource(DOC, 'invoices');
    expect(spec.label?.name).toBe('number');
    expect(spec.columns.map((f) => f.name)).toEqual(['amount', 'dueDate', 'isPaid', 'status']);
  });

  it('finds the routes, their permissions, the search and the filter (a fixed list first)', () => {
    const spec = describeResource(DOC, 'invoices');
    expect(spec).toMatchObject({
      path: '/api/v1/invoices',
      schemas: {
        row: 'InvoiceResponseDto',
        create: 'CreateInvoiceDto',
        update: 'UpdateInvoiceDto',
        option: 'InvoiceOptionDto',
      },
      routes: { get: true, create: true, update: true, remove: true, lookup: true },
      permissions: {
        view: 'invoices:view',
        create: 'invoices:create',
        update: 'invoices:update',
        remove: 'invoices:delete',
      },
      search: true,
      filter: { name: 'status', kind: 'enum', values: ['draft', 'sent', 'paid'] },
    });
    expect(describeResource(DOC, 'customers').filter).toBeUndefined();
  });

  it('keeps every filter the list takes: another record among them, by its picker', () => {
    expect(describeResource(DOC, 'invoices').filters).toEqual([
      { name: 'isPaid', kind: 'boolean' },
      { name: 'status', kind: 'enum', values: ['draft', 'sent', 'paid'] },
      { name: 'customerId', kind: 'ref', ref: { resource: 'customers', labelKey: 'label' } },
    ]);
    expect(describeResource(DOC, 'customers').filters).toEqual([]);
  });

  it('takes a yes/no filter when there is no fixed list', () => {
    const doc = clone();
    doc.paths['/api/v1/invoices']!.get!.parameters = doc.paths[
      '/api/v1/invoices'
    ]!.get!.parameters!.filter((q) => q.name !== 'status');
    expect(describeResource(doc, 'invoices').filter).toEqual({ name: 'isPaid', kind: 'boolean' });
  });

  it('picks a ref’s module by the Prisma relation, else by its name, else leaves an id', () => {
    const doc = clone();
    const create = doc.components!.schemas!.CreateInvoiceDto!;
    create.properties!.openedById = { type: 'string', format: 'uuid' };
    create.properties!.legacyId = { type: 'string', format: 'uuid' };
    const spec = describeResource(doc, 'invoices', new Map([['openedById', 'users']]));
    const field = (name: string) => spec.fields.find((f) => f.name === name);
    // A person is picked among the organization's members, whose picker names its rows `name`.
    expect(field('openedById')).toMatchObject({
      kind: 'ref',
      ref: { resource: 'members', labelKey: 'name' },
    });
    expect(field('legacyId')).toMatchObject({ kind: 'uuid' });
    expect(field('legacyId')!.ref).toBeUndefined();
  });

  it('picks a person among every account in a project without organizations', () => {
    const doc = clone();
    doc.paths['/api/v1/platform/users/lookup'] = doc.paths['/api/v1/members/lookup']!;
    delete doc.paths['/api/v1/members/lookup'];
    const create = doc.components!.schemas!.CreateInvoiceDto!;
    create.properties!.openedById = { type: 'string', format: 'uuid' };
    const spec = describeResource(doc, 'invoices', new Map([['openedById', 'users']]));
    expect(spec.fields.find((f) => f.name === 'openedById')).toMatchObject({
      kind: 'ref',
      ref: { resource: 'platform/users', labelKey: 'name' },
    });
  });

  it('leaves out what a page cannot show, and says so', () => {
    const doc = clone();
    doc.components!.schemas!.CreateInvoiceDto!.properties!.lines = {
      type: 'array',
      items: { type: 'object' },
    };
    const spec = describeResource(doc, 'invoices');
    expect(spec.skipped).toEqual(['lines']);
    expect(spec.fields.some((f) => f.name === 'lines')).toBe(false);
  });

  it('takes the module’s own list, not a longer route that ends with its name', () => {
    const doc = clone();
    const paths = Object.entries(doc.paths);
    const nested: OpenApi['paths'][string] = {
      get: {
        responses: {
          '200': {
            content: {
              'application/json': {
                schema: {
                  properties: { data: { items: { $ref: '#/components/schemas/NestedDto' } } },
                },
              },
            },
          },
        },
      },
    };
    // Listed first, as a module registered earlier puts it.
    doc.paths = Object.fromEntries<OpenApi['paths'][string]>([
      ['/api/v1/subscriptions/mine/invoices', nested],
      ...paths,
    ]);
    const spec = describeResource(doc, 'invoices');
    expect(spec.schemas.row).toBe(describeResource(DOC, 'invoices').schemas.row);
  });

  it('refuses a module the document does not have', () => {
    expect(() => describeResource(DOC, 'payments')).toThrow(MakeError);
    expect(() => describeResource(DOC, 'payments')).toThrow(/pnpm -w api:types/);
  });
});

describe('refTargets', () => {
  it('maps each id field to the module its relation points at, named relations too', () => {
    const schema = [
      'model User {',
      '  id String @id',
      '  @@map("users")',
      '}',
      'model TaskList {',
      '  id String @id',
      '  @@map("task_lists")',
      '}',
      'model Task {',
      '  id         String   @id',
      '  listId     String   @db.Uuid',
      '  list       TaskList @relation(fields: [listId], references: [id])',
      '  openedById String   @db.Uuid',
      '  openedBy   User     @relation("TaskOpenedBy", fields: [openedById], references: [id])',
      '  @@map("tasks")',
      '}',
    ].join('\n');
    expect(refTargets(schema, 'Task')).toEqual(
      new Map([
        ['listId', 'task-lists'],
        ['openedById', 'users'],
      ]),
    );
    expect(refTargets(schema, 'Nothing')).toEqual(new Map());
  });
});

describe('parseLabels', () => {
  it('reads field=label pairs, an enum value as field.value, labels with spaces', () => {
    expect(parseLabels('number=رقم الفاتورة, status.draft=مسودة,amount = المبلغ')).toEqual(
      new Map([
        ['number', 'رقم الفاتورة'],
        ['status.draft', 'مسودة'],
        ['amount', 'المبلغ'],
      ]),
    );
    expect(parseLabels(undefined)).toEqual(new Map());
  });

  it('refuses a part without a label', () => {
    expect(() => parseLabels('number')).toThrow(/field=label/);
  });
});
