import { snake } from '../fields';
import type { Names } from '../names';
import type { Ref } from '../render';
import type { Model, ModelField } from '../schema';
import { MakeError } from '../write';
import type { Column } from './values';

/** A table whose made-up records are written: what `make:module` makes, or one that is there. */
export interface DemoTable {
  names: Names;
  columns: readonly Column[];
  refs: readonly DemoRef[];
  /** Its records belong to an organization each. */
  scoped: boolean;
  /** It says when each record was made (`createdAt`). */
  dated: boolean;
  /** A record may turn out to be there already: by a name, a code, a pair. */
  unique: boolean;
  /** It keeps one record, or one an organization: the app's settings, its number. */
  single?: boolean;
  /** Where the values of its enums come from. */
  enums: string;
}
/** A ref, with what it holds of the record it points at (its `id`, unless told). */
export type DemoRef = Ref & { key?: string };

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const uncap = (word: string) => word.charAt(0).toLowerCase() + word.slice(1);
/** `lease_items` and `LeaseItem`, word by word. */
const wordsOf = (table: string) =>
  /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(table) ? table.split('_') : snake(uncap(table)).split('_');

/**
 * What some of a table's records are called in code: `leaseItems`. A table named in the singular
 * may be a word of the language (`class`): `classList`.
 */
export function listOf(table: string, model: string): string {
  const name = uncap(wordsOf(table).map(cap).join(''));
  return name === uncap(model) ? `${name}List` : name;
}

/** `LeaseItem`, `lease_items`, `lease-items` or `leaseItems`: the model someone asks for. */
export function modelNamed(models: readonly Model[], asked: string): Model {
  const plain = (name: string) => name.replace(/[-_]/g, '').toLowerCase();
  const found = models.find((m) => [m.table, m.name].some((name) => plain(name) === plain(asked)));
  if (found) return found;
  const like = models
    .map((m) => m.table)
    .filter((table) => wordsOf(table).some((word) => plain(asked).includes(word.slice(0, 4))));
  throw new MakeError(
    `No table called "${asked}" in prisma/schema.prisma${like.length > 0 ? `. Like it: ${like.join(', ')}` : ''}`,
  );
}

/** What the file of a table and what is in it are called, by the table's own name. */
export function namesOf({ name, table }: Pick<Model, 'name' | 'table'>): Names {
  const words = wordsOf(table);
  return {
    kebab: words.join('-'),
    camel: listOf(table, name),
    pascal: words.map(cap).join(''),
    constant: words.join('_').toUpperCase(),
    table,
    model: name,
    modelCamel: uncap(name),
    title: cap(words.join(' ')),
  };
}

const listed = (attrs: string, name: string) =>
  new RegExp(`\\b${name}:\\s*\\[([^\\]]*)\\]`).exec(attrs)?.[1]?.split(/\s*,\s*/) ?? [];

/** How long what is made may be, where it is not a word or two: none is cut that would fit. */
const LONGER: readonly (readonly [made: RegExp, width: number])[] = [
  [/mobile|landline|phone/, 13],
  [/nationalId|crNumber|date|birthDate/, 10],
  [/vatNumber/, 15],
  [/iban/, 24],
  [/uuid/, 36],
  [/time\(/, 5],
  [/code\(\)/, 6],
  [/country\(\)\.code/, 2],
  [/barcode/, 13],
  [/shortAddress/, 8],
  [/buildingNumber|additionalNumber/, 4],
  [/postalCode/, 5],
  [/hex/, 7],
  [/gender/, 6],
  [/userAgent/, 160],
  [/paragraph|description/, 300],
  [/sentence|message|note|address|answer|comment|headline|question|title|website/, 100],
];
/** `text`, cut where the column is too short for all that it could be. */
function fitted(text: string, width: number): string {
  // A fixed text, or one of some.
  const fixed = /^(?:faker\.pick\(\[)?'[^`]*'(?:\]\))?$/.test(text)
    ? Math.max(...[...text.matchAll(/'([^']*)'/g)].map((m) => m[1]!.length))
    : undefined;
  const digits = /^faker\.digits\((\d+)\)$/.exec(text)?.[1];
  const longest =
    fixed ?? (digits ? Number(digits) : (LONGER.find(([made]) => made.test(text))?.[1] ?? 50));
  return width === 0 || longest <= width ? text : `${text}.slice(0, ${width})`;
}

/** The smallest number a column cannot hold: `@db.Decimal(4, 2)` ends at 99.99. */
function belowOf(attrs: string): number | undefined {
  const [, digits, fraction] = /@db\.Decimal\((\d+)(?:,\s*(\d+))?\)/.exec(attrs) ?? [];
  if (digits) return 10 ** (Number(digits) - Number(fraction ?? 0));
  if (/@db\.TinyInt\b/.test(attrs)) return 128;
  return /@db\.SmallInt\b/.test(attrs) ? 32_768 : undefined;
}

/** A column of a table that is there; undefined when the made-up data has nothing of its type. */
function columnOf(f: ModelField, enums: ReadonlyMap<string, string[]>): Column | undefined {
  const { attrs, name, optional } = f;
  const preset = attrs.includes('@default(');
  const base = { name, column: snake(name), optional, preset, below: belowOf(attrs) };
  const values = enums.get(f.type);
  if (values) {
    const enumConst = `Object.values(${f.type})`;
    return { ...base, type: 'enum', values, enumName: f.type, enumConst };
  }
  // Its own number, when the database gives it none.
  const own = name === 'id';
  switch (f.type) {
    case 'String': {
      if (own || /@db\.(Uuid\b|Char\(36\))/.test(attrs)) return { ...base, type: 'uuid' };
      const long = /@db\.(Medium|Long)?Text\b/.test(attrs);
      const width = Number(/@db\.(?:Var)?Char\((\d+)\)/.exec(attrs)?.[1] ?? 0);
      return {
        ...base,
        // `country Char(2)` is its code.
        column: base.column.replace(/(^|_)country$/, width === 2 ? '$1country_code' : '$&'),
        type: long ? 'text' : 'string',
        stored: (text) => fitted(text, width),
      };
    }
    case 'Int':
      return { ...base, type: 'int', stored: (text) => (own ? 'n' : text) };
    case 'BigInt':
      return { ...base, type: 'bigint', stored: (text) => `BigInt(${own ? 'n' : text})` };
    case 'Decimal':
    case 'Float':
      return { ...base, type: 'decimal' };
    case 'Boolean':
      return { ...base, type: 'boolean' };
    case 'DateTime':
      if (/@db\.Time\b/.test(attrs)) return { ...base, type: 'time' };
      return { ...base, type: /@db\.Date\b/.test(attrs) ? 'date' : 'datetime' };
    case 'Json':
      return { ...base, type: 'json' };
    default:
      return undefined;
  }
}

/** What the database fills by itself. */
const FILLED = /@default\((now|autoincrement|dbgenerated|uuid|cuid|ulid|nanoid)\(|@updatedAt/;

/**
 * What `make:factory` reads of a table that is there already: its columns, but those the database
 * fills itself, and whose records its refs point at. `organizations`: the project has them.
 */
export function readTable(
  models: readonly Model[],
  enums: ReadonlyMap<string, string[]>,
  model: Model,
  organizations: boolean,
): DemoTable {
  const names = namesOf(model);
  const cannot = (f: ModelField, why: string) =>
    new MakeError(`${model.name}.${f.name}: ${why}. Write this table's records by hand`);
  const has = (m: Model, column: string) => m.fields.some((f) => f.name === column);
  const scoped = organizations && has(model, 'organizationId');
  const ofOrganization = (column: string) => scoped && column === 'organizationId';
  const columns: Column[] = [];
  const refs: DemoRef[] = [];
  for (const f of model.fields) {
    // A relation is written through its own column, and `search_text` and `sound_text` by the
    // database: MySQL's schema only says that they may be empty.
    const searched = /^(search|sound)Text$/.test(f.name) && f.optional;
    const skipped = f.list || searched || /@ignore\b/.test(f.attrs);
    if (skipped || FILLED.test(f.attrs) || models.some((m) => m.name === f.type)) continue;
    if (ofOrganization(f.name)) continue;
    const to = model.fields.find((r) => listed(r.attrs, 'fields').includes(f.name));
    if (!to) {
      const column = columnOf(f, enums);
      if (column) columns.push(column);
      // `Unsupported("tsvector")?`
      else if (!f.optional && !/@default\(|^\("[^"]*"\)\?/.test(f.attrs))
        throw cannot(f, `the made-up data has no ${f.type}`);
      continue;
    }
    const target = models.find((m) => m.name === to.type)!;
    const self = target === model;
    if (self && !f.optional) throw cannot(f, 'the first record would have none to point at');
    const key = listed(to.attrs, 'fields');
    if (key.filter((column) => !ofOrganization(column)).length > 1)
      throw cannot(f, `it points at one ${target.name} together with other columns`);
    const field = {
      name: f.name,
      column: snake(f.name),
      type: 'ref' as const,
      optional: f.optional,
    };
    columns.push(field);
    refs.push({
      field,
      model: target.name,
      modelCamel: uncap(target.name),
      table: target.table,
      back: names.camel,
      self,
      known: [],
      key: listed(to.attrs, 'references')[key.indexOf(f.name)],
      // Found among the organization's own records, or its members, or anywhere.
      scope: !scoped
        ? 'none'
        : has(target, 'organizationId')
          ? 'organization'
          : target.name === 'User'
            ? 'member'
            : 'none',
    });
  }
  /** A column no two records share, by itself. */
  const alone = (f: ModelField) => /@(id|unique)\b/.test(f.attrs);
  return {
    names,
    columns,
    refs,
    scoped,
    dated: model.fields.some((f) => f.name === 'createdAt' && f.type === 'DateTime'),
    unique:
      /^\s*@@(unique|id)\(/m.test(model.text) ||
      model.fields.some((f) => f.name !== 'id' && alone(f)),
    // An `id` that is 1 unless told is never told.
    single: model.fields.some(
      (f) => alone(f) && (ofOrganization(f.name) || /@id\b.*@default\((?!\w+\()/.test(f.attrs)),
    ),
    enums: '../../../src/generated/prisma',
  };
}
