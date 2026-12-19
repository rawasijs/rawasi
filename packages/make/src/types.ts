import type { Field, FieldType } from './fields';

/** How one field type looks in every layer of a generated module. */
interface TypeSpec {
  /** The value in the API and in services. */
  ts: string;
  /** The Prisma scalar and its native type attribute. */
  prisma: string;
  sql: string;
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

export const TYPE_SPECS: Record<Exclude<FieldType, 'enum'>, TypeSpec> = {
  string: {
    ts: 'string',
    prisma: 'String',
    sql: 'TEXT',
    validators: ['@Transform(trim)', '@IsString()', '@MinLength(1)', '@MaxLength(200)'],
    // An explicit type: Swagger reads an optional field's `string | null` as an object.
    api: "type: String, maxLength: 200, example: 'A name'",
    sample: "'Sample one'",
    other: "'Changed'",
  },
  text: {
    ts: 'string',
    prisma: 'String',
    sql: 'TEXT',
    validators: ['@IsString()', '@MaxLength(5000)'],
    api: 'type: String, maxLength: 5000',
    sample: "'Some longer text'",
    other: "'Other text'",
  },
  int: {
    ts: 'number',
    prisma: 'Int',
    sql: 'INTEGER',
    validators: ['@IsInt()'],
    api: "type: 'integer', example: 3",
    sample: '3',
    other: '7',
  },
  money: {
    ts: 'number',
    prisma: 'BigInt',
    sql: 'BIGINT',
    validators: ['@IsInt()', '@Min(0)'],
    api: "type: 'integer', minimum: 0, example: 14950, description: 'Halalas (14950 = 149.50 SAR)'",
    sample: '12_345',
    other: '999',
    fromDb: (v) => `Number(${v})`,
    toDb: (v) => `BigInt(${v})`,
  },
  boolean: {
    ts: 'boolean',
    prisma: 'Boolean',
    sql: 'BOOLEAN',
    validators: ['@IsBoolean()'],
    api: 'type: Boolean',
    sample: 'true',
    other: 'false',
  },
  date: {
    ts: 'string',
    prisma: 'DateTime @db.Date',
    sql: 'DATE',
    validators: ['@Matches(CIVIL_DATE)', '@IsISO8601({ strict: true })'],
    api: "type: String, format: 'date', example: '2026-01-15'",
    sample: "'2026-01-15'",
    other: "'2026-02-01'",
    fromDb: (v) => `${v}.toISOString().slice(0, 10)`,
    toDb: (v) => `new Date(\`\${${v}}T00:00:00.000Z\`)`,
  },
  datetime: {
    ts: 'Date',
    prisma: 'DateTime @db.Timestamptz(3)',
    sql: 'TIMESTAMPTZ(3)',
    validators: ['@Type(() => Date)', '@IsDate()'],
    api: "type: String, format: 'date-time'",
    sample: "'2026-01-15T09:00:00.000Z'",
    other: "'2026-02-01T09:00:00.000Z'",
  },
  uuid: {
    ts: 'string',
    prisma: 'String @db.Uuid',
    sql: 'UUID',
    validators: ['@IsUUID()'],
    api: "type: String, format: 'uuid'",
    sample: "'7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33'",
    other: "'1f4e9b20-6a7c-4d3e-8b2a-5c6d7e8f9a01'",
  },
  mobile: {
    ts: 'string',
    prisma: 'String',
    sql: 'TEXT',
    validators: ['@IsSaudiMobile()'],
    api: "type: String, example: '+966551234567', description: 'A Saudi mobile; 0551234567 and other local forms are stored as +966551234567'",
    sample: "'+966551234567'",
    other: "'+966559876543'",
  },
  ref: {
    ts: 'string',
    prisma: 'String @db.Uuid',
    sql: 'UUID',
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
    prisma: f.enumName,
    sql: `"${f.enumName}"`,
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

/** The text fields `search_text` is kept from (Postgres's `rawasi_search_key`). */
export const searchedText = (fields: Field[]) => fields.filter((f) => f.type === 'string');

/**
 * `search_text`'s expression: `sql` as a migration writes it, `prisma` as Postgres prints it back
 * (and Prisma reads it), so the schema and the database agree.
 */
export function searchExpression(fields: Field[]): { sql: string; prisma: string } | null {
  const texts = searchedText(fields);
  if (!texts.length) return null;
  const sql = texts
    .map((f) => (f.optional ? `coalesce("${f.column}", '')` : `"${f.column}"`))
    .join(` || ' ' || `);
  const printed = texts
    .map((f) => (f.optional ? `COALESCE(${f.column}, ''::text)` : f.column))
    .reduce((all, next) => `((${all} || ' '::text) || ${next})`);
  return { sql: `rawasi_search_key(${sql})`, prisma: `rawasi_search_key(${printed})` };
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
