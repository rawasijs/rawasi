import { Prisma } from '../../generated/prisma';
import type { SheetColumn } from './sheet';
import type { SheetSql } from './sheet-sql';

/** The names here come from the modules' own code, never from a request; quoted all the same. */
const name = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;
const names = (list: readonly string[]) => Prisma.raw(list.map(name).join(', '));

const CASTS: Partial<Record<SheetColumn['kind'], string>> = {
  int: '::integer',
  money: '::bigint',
  boolean: '::boolean',
  date: '::date',
  datetime: '::timestamptz',
  uuid: '::uuid',
  ref: '::uuid',
};

/** A field of the staged row, as its column's type. */
const value = (c: SheetColumn) => {
  const cast = c.kind === 'enum' && c.enumType ? `::${name(c.enumType)}` : (CASTS[c.kind] ?? '');
  return Prisma.raw(`(r.data ->> '${c.name.replace(/'/g, "''")}')${cast}`);
};

// rawasi:feature organizations
const whose = (
  scope: NonNullable<SheetColumn['ref']>['scope'],
  organizationId: string,
): Prisma.Sql => {
  switch (scope) {
    case 'organization':
      return Prisma.sql`AND t.organization_id = ${organizationId}::uuid`;
    case 'member':
      return Prisma.sql`AND EXISTS (SELECT 1 FROM memberships m WHERE m.user_id = t.id AND m.organization_id = ${organizationId}::uuid)`;
    case 'app':
      return Prisma.empty;
  }
};

// rawasi:end organizations
export const postgresqlSheets: SheetSql = {
  async stage(prisma, importId, rows, so) {
    // One statement, and the whole batch one parameter: many times quicker than one a value. Its
    // commit waits for no disk: rows staged again are no loss, rows lost in a crash are noticed.
    const staged = JSON.stringify(rows);
    const going = await prisma.$queryRaw<unknown[]>`
      WITH import AS (
        UPDATE sheet_imports
        SET progress = ${so.progress}, valid_rows = ${so.validRows}, invalid_rows = ${so.invalidRows}, updated_at = now()
        WHERE id = ${importId}::uuid AND status = 'checking' RETURNING id
      ), staged AS (
        INSERT INTO sheet_import_rows (import_id, line, data, problems, cells)
        SELECT import.id, r.line, nullif(r.data, 'null'), nullif(r.problems, 'null'), nullif(r.cells, 'null')
        FROM import, jsonb_to_recordset(${staged}::jsonb) AS r(line integer, data jsonb, problems jsonb, cells jsonb)
      )
      SELECT set_config('synchronous_commit', 'off', true) FROM import`;
    return going.length > 0;
  },

  insertRows: (
    sheet,
    importId,
    // rawasi:feature organizations
    organizationId,
    // rawasi:end organizations
  ) => {
    const columns = [
      'id',
      // rawasi:feature organizations
      'organization_id',
      // rawasi:end organizations
      ...sheet.columns.map((c) => c.column),
      'created_at',
      'updated_at',
    ];
    const values = [
      Prisma.sql`gen_random_uuid()`,
      // rawasi:feature organizations
      Prisma.sql`${organizationId}::uuid`,
      // rawasi:end organizations
      ...sheet.columns.map(value),
      Prisma.sql`now() - r.line * interval '1 millisecond'`,
      Prisma.sql`now()`,
    ];
    return Prisma.sql`INSERT INTO ${names([sheet.table])} (${names(columns)}) SELECT ${Prisma.join(values)} FROM sheet_import_rows r WHERE r.import_id = ${importId}::uuid AND r.data IS NOT NULL`;
  },

  findRefs: (
    ref,
    match,
    wanted,
    // rawasi:feature organizations
    organizationId,
    // rawasi:end organizations
  ) => {
    // Joined with the names, never `= ANY(…)`: a thousand names and a big table take one pass.
    const one = (same: string) =>
      Prisma.join(
        [
          Prisma.sql`SELECT w.name, t.id::text AS id FROM unnest(${wanted}::text[]) AS w(name) JOIN ${names([ref.table])} t ON ${Prisma.raw(same)}`,
          // rawasi:feature organizations
          whose(ref.scope, organizationId),
          // rawasi:end organizations
        ],
        ' ',
      );
    const known = ref.by.map((column) => `t.${name(column)}`);
    const each =
      match === 'id'
        ? [one('t.id = w.name::uuid')]
        : known.map((k) => one(`${match === 'exact' ? k : `rawasi_search_key(${k})`} = w.name`));
    return Prisma.sql`SELECT f.name, min(f.id) AS id, count(DISTINCT f.id) AS n FROM (${Prisma.join(each, ' UNION ALL ')}) f GROUP BY f.name`;
  },
};
