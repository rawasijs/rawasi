import type { Sheet, SheetColumn, SheetRef } from './sheet';

/** The names here come from the modules' own code, never from a request; quoted all the same. */
const name = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;

const CASTS: Partial<Record<SheetColumn['kind'], string>> = {
  int: '::integer',
  money: '::bigint',
  boolean: '::boolean',
  date: '::date',
  datetime: '::timestamptz',
  uuid: '::uuid',
  ref: '::uuid',
};

/**
 * Saves an import's checked rows ($1) as records, all in this one statement: every one or none.
 * rawasi:feature organizations
 * They belong to the organization ($2).
 * rawasi:end organizations
 * A list shows the newest first, so each is made a moment before the one above it in the file: the
 * list reads in the file's order.
 */
export function insertRowsSql(sheet: Sheet): string {
  const columns = sheet.columns.map((c) => name(c.column));
  const values = sheet.columns.map((c) => {
    const cast = c.kind === 'enum' && c.enumType ? `::${name(c.enumType)}` : (CASTS[c.kind] ?? '');
    return `(r.data ->> '${c.name.replace(/'/g, "''")}')${cast}`;
  });
  return [
    `INSERT INTO ${name(sheet.table)} (`,
    [
      '"id"',
      // rawasi:feature organizations
      '"organization_id"',
      // rawasi:end organizations
      ...columns,
      '"created_at"',
      '"updated_at"',
    ].join(', '),
    ') SELECT ',
    [
      'gen_random_uuid()',
      // rawasi:feature organizations
      '$2::uuid',
      // rawasi:end organizations
      ...values,
      "now() - r.line * interval '1 millisecond'",
      'now()',
    ].join(', '),
    ' FROM "sheet_import_rows" r WHERE r.import_id = $1::uuid AND r.data IS NOT NULL',
  ].join('');
}

// rawasi:feature organizations
const WHOSE: Readonly<Record<SheetRef['scope'], string>> = {
  app: '$2::uuid IS NOT NULL',
  organization: 't.organization_id = $2::uuid',
  member:
    'EXISTS (SELECT 1 FROM memberships m WHERE m.user_id = t.id AND m.organization_id = $2::uuid)',
};

// rawasi:end organizations
/** How a name in a file is compared with a record's: as it is, however it is spelled, or its id. */
export type RefMatch = 'exact' | 'spelled' | 'id';

/**
 * The records named in $1 (texts), one row per name: `{ name, id, n }`, `n` how many have it.
 * rawasi:feature organizations
 * Only those the organization ($2) may point at.
 * rawasi:end organizations
 */
export function findRefsSql(ref: SheetRef, match: RefMatch): string {
  // Joined with the names, never `= ANY(…)`: a thousand names and a big table take one pass.
  const one = (named: string) => {
    const wanted = match === 'id' ? 't.id = w.name::uuid' : `${named} = w.name`;
    const where = [
      wanted,
      // rawasi:feature organizations
      WHOSE[ref.scope],
      // rawasi:end organizations
    ];
    return `SELECT w.name, t.id::text AS id FROM unnest($1::text[]) AS w(name) JOIN ${name(ref.table)} t ON ${where.join(' AND ')}`;
  };
  const named = ref.by.map((column) => `t.${name(column)}`);
  const each =
    match === 'id'
      ? [one('')]
      : named.map((n) => one(match === 'exact' ? n : `rawasi_search_key(${n})`));
  return `SELECT f.name, min(f.id) AS id, count(DISTINCT f.id)::int AS n FROM (${each.join(' UNION ALL ')}) f GROUP BY f.name`;
}
