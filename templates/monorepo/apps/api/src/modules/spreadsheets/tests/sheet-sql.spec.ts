import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '../../../generated/prisma';
import type { Sheet, SheetRef } from '../sheet';
import { sheetSql, type RefMatch } from '../sheet-sql';
import { mysqlSheets } from '../sheet-sql.mysql';
import { postgresqlSheets } from '../sheet-sql.postgresql';

const label = { ar: 'x', en: 'x' };
const SHEET: Sheet = {
  resource: 'orders',
  table: 'orders',
  dto: class {},
  columns: [
    { name: 'number', column: 'number', kind: 'string', label },
    { name: 'amount', column: 'amount', kind: 'money', label },
    { name: 'dueDate', column: 'due_date', kind: 'date', label },
    { name: 'sentAt', column: 'sent_at', kind: 'datetime', label },
    { name: 'status', column: 'status', kind: 'enum', enumType: 'OrderStatus', label },
  ],
};
const USERS = { table: 'users', by: ['name', 'email'], scope: 'member' } as const;

const insert = (sql: typeof mysqlSheets, sheet = SHEET) =>
  sql.insertRows(
    sheet,
    'import-1',
    // rawasi:feature organizations
    'org-1',
    // rawasi:end organizations
  );
const find = (sql: typeof mysqlSheets, ref: SheetRef, match: RefMatch) =>
  sql.findRefs(
    ref,
    match,
    ['a', 'b'],
    // rawasi:feature organizations
    'org-1',
    // rawasi:end organizations
  );
/** The statement on one line. */
const flat = (sql: Prisma.Sql) => sql.text.replace(/\s+/g, ' ');

describe('sheetSql', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('is the one of the database the app runs on', () => {
    vi.stubEnv('DATABASE_URL', 'mysql://u@h/app');
    expect(sheetSql()).toBe(mysqlSheets);
    vi.stubEnv('DATABASE_URL', 'postgresql://u@h/app');
    expect(sheetSql()).toBe(postgresqlSheets);
  });
});

describe('on PostgreSQL', () => {
  it('saves the staged records in one statement, each value as its column’s type', () => {
    const sql = flat(insert(postgresqlSheets));
    expect(sql).toMatch(
      /^INSERT INTO "orders" \("id", .*"number", "amount", "due_date", "sent_at", "status", "created_at", "updated_at"\) SELECT gen_random_uuid\(\),/,
    );
    expect(sql).toContain(
      `(r.data ->> 'number'),(r.data ->> 'amount')::bigint,(r.data ->> 'dueDate')::date,(r.data ->> 'sentAt')::timestamptz,(r.data ->> 'status')::"OrderStatus"`,
    );
    expect(insert(postgresqlSheets).values.at(-1)).toBe('import-1');
    expect(sql).toMatch(/WHERE r\.import_id = \$\d::uuid AND r\.data IS NOT NULL$/);
    // rawasi:feature organizations
    expect(sql).toContain('gen_random_uuid(),$1::uuid,');
    expect(insert(postgresqlSheets).values).toEqual(['org-1', 'import-1']);
    // rawasi:end organizations
  });

  it('looks for names as they are, spelled any way, or ids, in each column a record is known by', () => {
    const exact = flat(find(postgresqlSheets, USERS, 'exact'));
    expect(exact).toContain('JOIN "users" t ON t."name" = w.name');
    expect(exact).toContain('UNION ALL');
    expect(exact).toContain('JOIN "users" t ON t."email" = w.name');
    expect(find(postgresqlSheets, USERS, 'exact').values).toContainEqual(['a', 'b']);
    expect(flat(find(postgresqlSheets, USERS, 'spelled'))).toContain(
      'rawasi_search_key(t."name") = w.name',
    );
    expect(flat(find(postgresqlSheets, USERS, 'id'))).toContain('t.id = w.name::uuid');
  });
});

describe('on MySQL', () => {
  it('saves the staged records in one statement, each value as its column’s type', () => {
    const sql = flat(insert(mysqlSheets));
    expect(sql).toMatch(
      /^INSERT INTO `orders` \(`id`, .*`number`, `amount`, `due_date`, `sent_at`, `status`, `created_at`, `updated_at`\) SELECT UUID\(\),/,
    );
    expect(sql).toContain(
      `COLUMNS (c0 LONGTEXT PATH '$."number"' ERROR ON ERROR, c1 BIGINT PATH '$."amount"' ERROR ON ERROR, c2 DATE PATH '$."dueDate"' ERROR ON ERROR, c3 VARCHAR(40) PATH '$."sentAt"' ERROR ON ERROR, c4 LONGTEXT PATH '$."status"' ERROR ON ERROR)`,
    );
    expect(sql).toContain("CAST(REPLACE(REPLACE(f.c3, 'T', ' '), 'Z', '') AS DATETIME(3))");
    // Their clock is the server's own: times are kept in UTC.
    expect(sql).not.toMatch(/\bnow\(/i);
    expect(insert(mysqlSheets).values.at(-1)).toBe('import-1');
    // rawasi:feature organizations
    expect(insert(mysqlSheets).values).toEqual(['org-1', 'import-1']);
    // rawasi:end organizations
  });

  it('writes the default MySQL cannot keep for a JSON column, unless the file has it', () => {
    // The staff's roles: `permissions Json @default("[]")`.
    const roles = { ...SHEET, table: 'roles' };
    expect(flat(insert(mysqlSheets, roles))).toMatch(
      /`updated_at`, `permissions`\) SELECT .*UTC_TIMESTAMP\(3\),'\[\]' FROM/,
    );
    const permissions = {
      name: 'permissions',
      column: 'permissions',
      kind: 'text',
      label,
    } as const;
    const given = flat(insert(mysqlSheets, { ...roles, columns: [permissions] }));
    expect(given.match(/`permissions`/g)).toHaveLength(1);
    expect(given).not.toContain("'[]'");
  });

  it('looks for names as they are, spelled any way, or ids, in each column a record is known by', () => {
    const exact = flat(find(mysqlSheets, USERS, 'exact'));
    expect(exact).toContain('FROM `users` t WHERE t.`name` COLLATE utf8mb4_bin IN ($1,$2)');
    expect(exact).toContain('UNION ALL');
    expect(exact).toContain('t.`email` COLLATE utf8mb4_bin IN');
    expect(flat(find(mysqlSheets, USERS, 'spelled'))).toContain('REGEXP_REPLACE(t.`name`,');
    expect(flat(find(mysqlSheets, USERS, 'id'))).toContain('WHERE t.id IN ($1,$2)');
  });
});
// rawasi:feature organizations

describe('findRefs', () => {
  it('only among the organization’s own records, or its members', () => {
    for (const sql of [postgresqlSheets, mysqlSheets]) {
      const scoped = (scope: SheetRef['scope']) =>
        find(sql, { table: 't', by: ['name'], scope }, 'exact');
      expect(flat(scoped('organization'))).toMatch(/AND t\.organization_id = \$\d/);
      expect(flat(scoped('member'))).toMatch(/m\.user_id = t\.id AND m\.organization_id = \$\d/);
      expect(scoped('organization').values).toContain('org-1');
      expect(flat(scoped('app'))).not.toContain('organization_id');
    }
  });
});
// rawasi:end organizations
