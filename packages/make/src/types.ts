import { mysqlSearchColumn, type SearchKind, type SqlEngine } from './engine';
import type { Field, FieldType } from './fields';

/** A column's type: Prisma's scalar with its native type attribute, and the SQL one. */
interface ColumnType {
  prisma: string;
  sql: string;
}

/** How one field type looks in every layer of a generated module. */
interface TypeSpec {
  /** The value in the API and in services. */
  ts: string;
  /** Its column on each engine. */
  column: Record<SqlEngine, ColumnType>;
  /** class-validator (and class-transformer) decorators for the create DTO. */
  validators: string[];
  /** Swagger extras for the field. */
  api: string;
  /** A valid value, and a different one, for the generated tests (TS source). */
  sample: string;
  other: string;
  /** Converts the database value to the API value (`v` is the row's value); identity when absent. */
  fromDb?: (v: string) => string;
  /** Converts the API value to the database value. */
  toDb?: (v: string) => string;
}

const both = (type: ColumnType) => ({ postgresql: type, mysql: type });

/** A record's id, its own or another's. */
export const ID: Record<SqlEngine, ColumnType> = {
  postgresql: { prisma: 'String @db.Uuid', sql: 'UUID' },
  mysql: { prisma: 'String @db.Char(36)', sql: 'CHAR(36)' },
};

export const TYPE_SPECS: Record<Exclude<FieldType, 'enum'>, TypeSpec> = {
  string: {
    ts: 'string',
    column: {
      postgresql: { prisma: 'String', sql: 'TEXT' },
      mysql: { prisma: 'String @db.VarChar(255)', sql: 'VARCHAR(255)' },
    },
    validators: ['@Transform(trim)', '@IsString()', '@MinLength(1)', '@MaxLength(200)'],
    // An explicit type: Swagger reads an optional field's `string | null` as an object.
    api: "type: String, maxLength: 200, example: 'A name'",
    sample: "'Sample one'",
    other: "'Changed'",
  },
  text: {
    ts: 'string',
    column: {
      postgresql: { prisma: 'String', sql: 'TEXT' },
      mysql: { prisma: 'String @db.Text', sql: 'TEXT' },
    },
    validators: ['@IsString()', '@MaxLength(5000)'],
    api: 'type: String, maxLength: 5000',
    sample: "'Some longer text'",
    other: "'Other text'",
  },
  int: {
    ts: 'number',
    column: both({ prisma: 'Int', sql: 'INTEGER' }),
    validators: ['@IsInt()'],
    api: "type: 'integer', example: 3",
    sample: '3',
    other: '7',
  },
  money: {
    ts: 'number',
    column: both({ prisma: 'BigInt', sql: 'BIGINT' }),
    validators: ['@IsInt()', '@Min(0)'],
    api: "type: 'integer', minimum: 0, example: 14950, description: 'Halalas (14950 = 149.50 SAR)'",
    sample: '12_345',
    other: '999',
    fromDb: (v) => `Number(${v})`,
    toDb: (v) => `BigInt(${v})`,
  },
  boolean: {
    ts: 'boolean',
    column: both({ prisma: 'Boolean', sql: 'BOOLEAN' }),
    validators: ['@IsBoolean()'],
    api: 'type: Boolean',
    sample: 'true',
    other: 'false',
  },
  date: {
    ts: 'string',
    column: both({ prisma: 'DateTime @db.Date', sql: 'DATE' }),
    validators: ['@Matches(CIVIL_DATE)', '@IsISO8601({ strict: true })'],
    api: "type: String, format: 'date', example: '2026-01-15'",
    sample: "'2026-01-15'",
    other: "'2026-02-01'",
    fromDb: (v) => `${v}.toISOString().slice(0, 10)`,
    toDb: (v) => `new Date(\`\${${v}}T00:00:00.000Z\`)`,
  },
  datetime: {
    ts: 'Date',
    column: {
      postgresql: { prisma: 'DateTime @db.Timestamptz(3)', sql: 'TIMESTAMPTZ(3)' },
      mysql: { prisma: 'DateTime @db.DateTime(3)', sql: 'DATETIME(3)' },
    },
    validators: ['@Type(() => Date)', '@IsDate()'],
    api: "type: String, format: 'date-time'",
    sample: "'2026-01-15T09:00:00.000Z'",
    other: "'2026-02-01T09:00:00.000Z'",
  },
  uuid: {
    ts: 'string',
    column: ID,
    validators: ['@IsUUID()'],
    api: "type: String, format: 'uuid'",
    sample: "'7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33'",
    other: "'1f4e9b20-6a7c-4d3e-8b2a-5c6d7e8f9a01'",
  },
  mobile: {
    ts: 'string',
    column: {
      postgresql: { prisma: 'String', sql: 'TEXT' },
      mysql: { prisma: 'String @db.VarChar(20)', sql: 'VARCHAR(20)' },
    },
    validators: ['@IsSaudiMobile()'],
    api: "type: String, example: '+966551234567', description: 'A Saudi mobile; 0551234567 and other local forms are stored as +966551234567'",
    sample: "'+966551234567'",
    other: "'+966559876543'",
  },
  ref: {
    ts: 'string',
    column: ID,
    validators: ['@IsUUID()'],
    api: "type: String, format: 'uuid'",
    sample: "'7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33'",
    other: "'1f4e9b20-6a7c-4d3e-8b2a-5c6d7e8f9a01'",
  },
};

export function spec(f: Field): TypeSpec {
  if (f.type !== 'enum') return TYPE_SPECS[f.type];
  if (!f.enumName || !f.enumConst || !f.values)
    throw new Error(`Enum field ${f.name} has no type name yet`);
  return {
    ts: f.enumName,
    column: {
      postgresql: { prisma: f.enumName, sql: `"${f.enumName}"` },
      mysql: { prisma: f.enumName, sql: `ENUM(${f.values.map((v) => `'${v}'`).join(', ')})` },
    },
    validators: [`@IsIn(${f.enumConst})`],
    // Swagger wants a mutable array.
    api: `enum: [...${f.enumConst}]`,
    sample: `'${f.values[0]}'`,
    other: `'${f.values[1]}'`,
  };
}

/** The enum fields of a module. */
export const enums = (fields: Field[]) => fields.filter((f) => f.type === 'enum');

/** The field's TypeScript type in the API (`| null` when optional). */
export const tsType = (f: Field) => `${spec(f).ts}${f.optional ? ' | null' : ''}`;

/** Fields `search` matches: text by case-insensitive contains, mobiles by their digits. */
export const searchable = (fields: Field[]) =>
  fields.filter((f) => f.type === 'string' || f.type === 'mobile');

/** The fields each search column is kept from: every text, and the names among them. */
const SEARCHED: Record<SearchKind, (f: Field) => boolean> = {
  search: (f) => f.type === 'string',
  sound: (f) => f.named === true,
};

/** The fields `search` finds in either language. */
export const nameFields = (fields: Field[]) => fields.filter(SEARCHED.sound);

/**
 * A column the database keeps to search a module by: `search_text`, its texts however they are
 * spelled, or `sound_text`, its names as they sound. `prisma` is its line in the schema after the
 * type, and `sql` its column in the migration. PostgreSQL's schema has the expression as the
 * database prints it back, so the two agree; none in a module with nothing to keep in it.
 */
export function searchColumn(
  fields: Field[],
  engine: SqlEngine,
  kind: SearchKind = 'search',
): ColumnType | null {
  const texts = fields.filter(SEARCHED[kind]);
  if (!texts.length) return null;
  if (engine === 'mysql') {
    const parts = texts.map((f) =>
      f.optional ? `COALESCE(\`${f.column}\`, '')` : `\`${f.column}\``,
    );
    const source = parts.length > 1 ? `CONCAT(${parts.join(", ' ', ")})` : parts[0]!;
    return { prisma: `@map("${kind}_text") @db.LongText`, sql: mysqlSearchColumn(source, kind) };
  }
  const sql = texts
    .map((f) => (f.optional ? `coalesce("${f.column}", '')` : `"${f.column}"`))
    .join(` || ' ' || `);
  const printed = texts
    .map((f) => (f.optional ? `COALESCE(${f.column}, ''::text)` : f.column))
    .reduce((all, next) => `((${all} || ' '::text) || ${next})`);
  return {
    prisma: `@default(dbgenerated("rawasi_${kind}_key(${printed})")) @map("${kind}_text")`,
    sql: `TEXT GENERATED ALWAYS AS (rawasi_${kind}_key(${sql})) STORED`,
  };
}

/** Fields the list filters on exactly. */
export const filterable = (fields: Field[]) =>
  fields.filter((f) => isId(f) || f.type === 'boolean' || f.type === 'enum');

/** A field holding another record's id (a plain uuid or a ref). */
export const isId = (f: Field) => f.type === 'uuid' || f.type === 'ref';

/** `propertyId` → `property`: the relation's name on this model. */
export const relationName = (f: Field) => f.name.replace(/Id$/, '');

/**
 * The field a picker shows for a record (its lookup's `label`): the first string, else the first
 * mobile. A module without one has no lookup route.
 */
export const labelField = (fields: Field[]) =>
  fields.find((f) => f.type === 'string') ?? fields.find((f) => f.type === 'mobile');
