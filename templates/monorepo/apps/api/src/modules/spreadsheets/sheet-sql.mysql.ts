import { mysqlSearchKey } from '@rawasi/shared';
import { Prisma } from '../../generated/prisma';
import type { Sheet, SheetColumn } from './sheet';
import type { SheetSql } from './sheet-sql';

/*
 * MySQL 8 and MariaDB 10.6 or newer. Their clock (NOW()) is in the server's own time zone, so
 * every time here is UTC_TIMESTAMP, as Prisma writes them.
 */

/** The names here come from the modules' own code, never from a request; quoted all the same. */
const name = (identifier: string) => `\`${identifier.replace(/`/g, '``')}\``;
const names = (list: readonly string[]) => Prisma.raw(list.map(name).join(', '));

/** What a field of the staged row is read as; any other is a text. */
const TYPES: Partial<Record<SheetColumn['kind'], string>> = {
  int: 'INT',
  money: 'BIGINT',
  boolean: 'TINYINT',
  date: 'DATE',
  // Read as the text it is («…T10:20:30.000Z») and made a time below: UTC, as every time is kept.
  datetime: 'VARCHAR(40)',
  uuid: 'CHAR(36)',
  ref: 'CHAR(36)',
};

const value = (c: SheetColumn, i: number) =>
  Prisma.raw(
    c.kind === 'datetime'
      ? `CAST(REPLACE(REPLACE(f.c${i}, 'T', ' '), 'Z', '') AS DATETIME(3))`
      : `f.c${i}`,
  );

/**
 * The JSON columns the file does not have, with the default the schema gives them
 * (`tags Json @default("[]")`). MySQL keeps none for JSON: Prisma writes it with each record, and
 * so does an import.
 */
const defaults = (sheet: Sheet) =>
  (
    Prisma.dmmf.datamodel.models.find((m) => (m.dbName ?? m.name) === sheet.table)?.fields ?? []
  ).flatMap((f) => {
    const column = f.dbName ?? f.name;
    return f.type === 'Json' &&
      typeof f.default === 'string' &&
      !sheet.columns.some((c) => c.column === column)
      ? [{ column, value: Prisma.raw(`'${f.default.replace(/['\\]/g, '\\$&')}'`) }]
      : [];
  });

// rawasi:feature organizations
const whose = (
  scope: NonNullable<SheetColumn['ref']>['scope'],
  organizationId: string,
): Prisma.Sql => {
  switch (scope) {
    case 'organization':
      return Prisma.sql`AND t.organization_id = ${organizationId}`;
    case 'member':
      return Prisma.sql`AND EXISTS (SELECT 1 FROM memberships m WHERE m.user_id = t.id AND m.organization_id = ${organizationId})`;
    case 'app':
      return Prisma.empty;
  }
};

// rawasi:end organizations
/** A staged row without its empty parts: a missing one is NULL, a `null` one is JSON's null. */
const present = (row: object) =>
  Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null));

export const mysqlSheets: SheetSql = {
  stage: (prisma, importId, rows, so) =>
    prisma.$transaction(async (tx) => {
      const going = await tx.$executeRaw`
        UPDATE sheet_imports
        SET progress = ${so.progress}, valid_rows = ${so.validRows}, invalid_rows = ${so.invalidRows}, updated_at = UTC_TIMESTAMP(3)
        WHERE id = ${importId} AND status = 'checking'`;
      if (going === 0) return false;
      // The whole batch one parameter: many times quicker than one a value.
      const staged = JSON.stringify(rows.map(present));
      await tx.$executeRaw`
        INSERT INTO sheet_import_rows (import_id, line, data, problems, cells)
        SELECT ${importId}, r.line, r.data, r.problems, r.cells
        FROM JSON_TABLE(${staged}, '$[*]' COLUMNS (
          line INT PATH '$.line', data JSON PATH '$.data', problems JSON PATH '$.problems', cells JSON PATH '$.cells'
        )) r`;
      return true;
    }),

  insertRows: (
    sheet,
    importId,
    // rawasi:feature organizations
    organizationId,
    // rawasi:end organizations
  ) => {
    const unsaid = defaults(sheet);
    const columns = [
      'id',
      // rawasi:feature organizations
      'organization_id',
      // rawasi:end organizations
      ...sheet.columns.map((c) => c.column),
      'created_at',
      'updated_at',
      ...unsaid.map((d) => d.column),
    ];
    const values = [
      Prisma.sql`UUID()`,
      // rawasi:feature organizations
      Prisma.sql`${organizationId}`,
      // rawasi:end organizations
      ...sheet.columns.map(value),
      Prisma.sql`UTC_TIMESTAMP(3) - INTERVAL (r.line * 1000) MICROSECOND`,
      Prisma.sql`UTC_TIMESTAMP(3)`,
      ...unsaid.map((d) => d.value),
    ];
    // A value that does not fit its column stops the statement: never a NULL in its place.
    const fields = sheet.columns.map(
      (c, i) =>
        `c${i} ${TYPES[c.kind] ?? 'LONGTEXT'} PATH '$.${JSON.stringify(c.name)}' ERROR ON ERROR`,
    );
    return Prisma.sql`INSERT INTO ${names([sheet.table])} (${names(columns)}) SELECT ${Prisma.join(values)} FROM sheet_import_rows r, JSON_TABLE(r.data, '$' COLUMNS (${Prisma.raw(fields.join(', '))})) f WHERE r.import_id = ${importId} AND r.data IS NOT NULL`;
  },

  findRefs: (
    ref,
    match,
    wanted,
    // rawasi:feature organizations
    organizationId,
    // rawasi:end organizations
  ) => {
    // `IN` a list of values, which each row looks itself up in once: a thousand names and a big
    // table take one pass. Compared letter for letter (_bin), as PostgreSQL compares.
    const one = (known: Prisma.Sql) =>
      Prisma.join(
        [
          Prisma.sql`SELECT ${known} AS name, t.id AS id FROM ${names([ref.table])} t WHERE ${known} IN (${Prisma.join([...wanted])})`,
          // rawasi:feature organizations
          whose(ref.scope, organizationId),
          // rawasi:end organizations
        ],
        ' ',
      );
    const known = ref.by.map((column) => `t.${name(column)}`);
    const each =
      match === 'id'
        ? [one(Prisma.raw('t.id'))]
        : known.map((k) =>
            one(Prisma.raw(`${match === 'exact' ? k : mysqlSearchKey(k)} COLLATE utf8mb4_bin`)),
          );
    return Prisma.sql`SELECT f.name, min(f.id) AS id, count(DISTINCT f.id) AS n FROM (${Prisma.join(each, ' UNION ALL ')}) f GROUP BY f.name`;
  },
};
