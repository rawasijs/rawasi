import { mysqlSearchKey } from '@rawasi/shared';
import { Prisma } from '../generated/prisma';
import { isUniqueViolation } from './prisma-errors';

/*
 * What PostgreSQL and MySQL write differently, in one place: every other line of the app runs on
 * either, so moving it is prisma/ and DATABASE_URL. MariaDB is MySQL here (`mysql://`).
 */

export type Engine = 'postgresql' | 'mysql';

/** The database the app runs on, as DATABASE_URL says. */
export const engine = (): Engine =>
  process.env.DATABASE_URL?.startsWith('mysql:') ? 'mysql' : 'postgresql';

/**
 * What the server still has to be told, for the log when the API starts. MariaDB 11.6 and newer, as
 * they come, refuse one of two writes to a record made at the same moment («Record has changed
 * since last read»): at READ COMMITTED the second waits for the first, as on the others.
 */
export async function serverProblem(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
): Promise<string | undefined> {
  if (engine() !== 'mysql') return undefined;
  const rows = await db.$queryRaw<{ Variable_name: string; Value: string }[]>`
    SHOW VARIABLES WHERE Variable_name IN ('innodb_snapshot_isolation', 'tx_isolation')`;
  const setting = Object.fromEntries(rows.map((r) => [r.Variable_name, r.Value]));
  return setting.innodb_snapshot_isolation === 'ON' && setting.tx_isolation !== 'READ-COMMITTED'
    ? 'This MariaDB refuses one of two writes to a record made at the same moment: set transaction-isolation = READ-COMMITTED under [mysqld] and restart it (docker-compose.yml has it)'
    : undefined;
}

/**
 * The columns the database keeps by itself (`search_text`), as `table.column`: a write that names one
 * is refused. Asked of the database, since on MySQL the schema does not say which they are.
 */
export async function generatedColumns(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
): Promise<ReadonlySet<string>> {
  const rows =
    engine() === 'mysql'
      ? await db.$queryRaw<{ name: string }[]>`
          SELECT CONCAT(table_name, '.', column_name) AS name FROM information_schema.columns
          WHERE table_schema = DATABASE() AND generation_expression <> ''`
      : await db.$queryRaw<{ name: string }[]>`
          SELECT table_name || '.' || column_name AS name FROM information_schema.columns
          WHERE table_schema = current_schema() AND is_generated = 'ALWAYS'`;
  return new Set(rows.map((r) => r.name));
}

/** An id inside raw SQL: PostgreSQL compares a uuid column with nothing but a uuid. */
export const uuid = (id: string): Prisma.Sql =>
  engine() === 'mysql' ? Prisma.sql`${id}` : Prisma.sql`${id}::uuid`;

/** A column as `searchKey` (@rawasi/shared) writes it, inside raw SQL: a name however spelled. */
export const searchKeySql = (column: string): Prisma.Sql =>
  Prisma.raw(engine() === 'mysql' ? mysqlSearchKey(column) : `rawasi_search_key(${column})`);

type Text = { equals?: string; contains?: string };

/**
 * A filter on a text that ignores case: `{ title: ignoringCase({ contains: q }) }`. PostgreSQL has
 * to be told; MySQL's texts ignore it already, but for a unique one (`anyCase`).
 */
export const ignoringCase = (filter: Text): Text => {
  const insensitive = { ...filter, mode: 'insensitive' };
  return engine() === 'mysql' ? filter : insensitive;
};

/**
 * How an address may be written, for a search in a column kept unique (`fromPath`): MySQL tells its
 * capitals apart, so what is typed is looked for as it is, and in small letters.
 */
export const anyCase = (text: string): string[] => [...new Set([text, text.toLowerCase()])];

/**
 * The order people read names in, for a model with a `searchText` that begins with them:
 * `orderBy: [...byName(), { id: 'asc' }]`, or `byName('title')` when that is what it is called.
 * PostgreSQL keeps the order on the column (`rawasi_ar`); MySQL has no such collation and parts
 * «أحمد» from «احمد», so there the search text comes first.
 */
export const byName = <Name extends string = 'name'>(
  name = 'name' as Name,
): (Record<Name, 'asc'> | { searchText: 'asc' })[] => {
  const own = { [name]: 'asc' } as Record<Name, 'asc'>;
  return engine() === 'mysql' ? [{ searchText: 'asc' }, own] : [own];
};

/**
 * A list of texts, kept as JSON (`Json @default("[]")`): the list every engine has. Rows with a
 * value in it: `where: { tags: { array_contains: [tag] } }`.
 */
export const textList = (value: Prisma.JsonValue | undefined): string[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];

/**
 * An `upsert` two requests may make at once: `upserting(() => db.cmsVisit.upsert({ … }))`.
 * PostgreSQL writes it in one statement. For MySQL Prisma looks first and writes after, so the
 * second of two may find the record made in between: tried once more, it updates it.
 */
export async function upserting<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (e) {
    if (engine() === 'mysql' && isUniqueViolation(e)) return write();
    throw e;
  }
}
