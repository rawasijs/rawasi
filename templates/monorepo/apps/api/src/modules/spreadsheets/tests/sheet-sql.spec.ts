import { describe, expect, it } from 'vitest';
import type { Sheet } from '../sheet';
import { findRefsSql, insertRowsSql } from '../sheet-sql';

const label = { ar: 'x', en: 'x' };
const SHEET: Sheet = {
  resource: 'orders',
  table: 'orders',
  dto: class {},
  columns: [
    { name: 'number', column: 'number', kind: 'string', label },
    { name: 'amount', column: 'amount', kind: 'money', label },
    { name: 'dueDate', column: 'due_date', kind: 'date', label },
    { name: 'status', column: 'status', kind: 'enum', enumType: 'OrderStatus', label },
  ],
};

describe('insertRowsSql', () => {
  it('saves the staged records in one statement, each value as its column’s type', () => {
    const sql = insertRowsSql(SHEET);
    expect(sql).toContain('INSERT INTO "orders" ("id", ');
    expect(sql).toContain('"number", "amount", "due_date", "status", "created_at", "updated_at")');
    expect(sql).toContain(
      `(r.data ->> 'number'), (r.data ->> 'amount')::bigint, (r.data ->> 'dueDate')::date, (r.data ->> 'status')::"OrderStatus"`,
    );
    expect(sql).toContain('WHERE r.import_id = $1::uuid AND r.data IS NOT NULL');
    // rawasi:feature organizations
    expect(sql).toContain('gen_random_uuid(), $2::uuid, ');
    // rawasi:end organizations
  });
});

describe('findRefsSql', () => {
  it('looks for names as they are, spelled any way, or ids, in each column a record is known by', () => {
    const ref = { table: 'users', by: ['name', 'email'], scope: 'member' } as const;
    const exact = findRefsSql(ref, 'exact');
    expect(exact).toContain('JOIN "users" t ON t."name" = w.name');
    expect(exact).toContain('UNION ALL');
    expect(exact).toContain('JOIN "users" t ON t."email" = w.name');
    expect(findRefsSql(ref, 'spelled')).toContain('rawasi_search_key(t."name") = w.name');
    expect(findRefsSql(ref, 'id')).toContain('t.id = w.name::uuid');
  });
  // rawasi:feature organizations

  it('only among the organization’s own records, or its members', () => {
    const sql = (scope: 'app' | 'organization' | 'member') =>
      findRefsSql({ table: 't', by: ['name'], scope }, 'exact');
    expect(sql('organization')).toContain('t.organization_id = $2::uuid');
    expect(sql('member')).toContain('m.organization_id = $2::uuid');
    expect(sql('app')).not.toContain('organization_id');
  });
  // rawasi:end organizations
});
