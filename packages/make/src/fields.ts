/** The column kinds a generated module supports, each with one fixed meaning. */
export const FIELD_TYPES = [
  /** Short text, searched by `search` (max 200). */
  'string',
  /**
   * A person's or a company's name (`driver:name`): a `string` that `search` finds in Arabic and in
   * English, whichever it was written in. A `string` called `name`, `customerName` or `nameEn` is
   * one without saying so.
   */
  'name',
  /** Long text (max 5000). */
  'text',
  'int',
  /** Integer halalas, never negative (BIGINT in the database, number in the API). */
  'money',
  'boolean',
  /** A civil date, `YYYY-MM-DD` (a due date, a birthday). */
  'date',
  /** An instant, ISO 8601 UTC. */
  'datetime',
  /** Another record's id; filterable. */
  'uuid',
  /**
   * A Saudi mobile: any local form in (`0551234567`, `+966 55 123 4567`), `+966551234567` stored
   * and returned; anything else is a 400. Searched by its digits (`0551` finds it).
   */
  'mobile',
  /**
   * Another module's record (`propertyId:ref:properties`): a real relation with a foreign key,
   * checked on create and update (400 when it does not exist). Filterable.
   */
  'ref',
  /**
   * One of a fixed list (`kind:enum:apartment|shop|office`): an enum in the database, the values in
   * `<module>.enums.ts`, `@IsIn` on input, filterable. Lowercase snake_case values, two or more.
   */
  'enum',
] as const;

/** A type as `--fields` takes it. */
export type FieldTypeName = (typeof FIELD_TYPES)[number];
/** A type as a field has it: a `name` is a `string`, with `named`. */
export type FieldType = Exclude<FieldTypeName, 'name'>;

export interface Field {
  /** `dueDate` */
  name: string;
  /** `due_date` */
  column: string;
  type: FieldType;
  optional: boolean;
  /** For `string`: a name, kept by the database as it sounds too (`sound_text`). */
  named?: true;
  /** For `ref`: the module it points at, plural kebab-case (`properties`). */
  ref?: string;
  /** For `enum`: its values, in order (the first is the sample in tests). */
  values?: string[];
  /** For `enum`, set once the module's name is known: the type (`UnitKind`) and its values' constant (`UNIT_KIND_VALUES`). */
  enumName?: string;
  enumConst?: string;
}

const RESERVED = new Set(['id', 'createdAt', 'updatedAt']);
const CAMEL = /^[a-z][a-zA-Z0-9]*$/;
/** What a name is called: `name`, `customerName`, in a language or not (`nameAr`, `companyNameEn`). */
const NAMED = /^(?:name|[a-z][a-zA-Z0-9]*Name)(?:Ar|En)?$/;

export const snake = (camel: string) => camel.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** `"number:string amount:money dueDate:date? isPaid:boolean"` → fields. Default: one `name:string`. */
export function parseFields(spec: string | undefined): Field[] {
  const parts = (spec ?? 'name:string')
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (parts.length === 0) throw new Error('Give at least one field');
  const seen = new Set<string>();
  return parts.map((part) => {
    const m = /^([^:]+):([a-z]+)(?::([a-z][a-z0-9_|-]*))?(\?)?$/.exec(part);
    if (!m)
      throw new Error(
        `"${part}" must look like name:type, name:type?, name:ref:module or name:enum:a|b`,
      );
    const [, name, type, arg, optional] = m as unknown as [
      string,
      string,
      string,
      string | undefined,
      string | undefined,
    ];
    if (!CAMEL.test(name)) throw new Error(`Field "${name}" must be camelCase`);
    if (RESERVED.has(name)) throw new Error(`Field "${name}" is added for you`);
    if (seen.has(name)) throw new Error(`Field "${name}" is listed twice`);
    if (!(FIELD_TYPES as readonly string[]).includes(type))
      throw new Error(`Field "${name}": type must be one of ${FIELD_TYPES.join(', ')}`);
    if (type === 'ref' && !(arg && /^[a-z][a-z0-9-]*$/.test(arg)))
      throw new Error(`Field "${name}": a ref needs its module (${name}:ref:<module>)`);
    if (type === 'enum' && !(arg && /^[a-z][a-z0-9_]*(\|[a-z][a-z0-9_]*)+$/.test(arg)))
      throw new Error(
        `Field "${name}": an enum needs two or more lowercase values (${name}:enum:draft|sent)`,
      );
    if (arg && type !== 'ref' && type !== 'enum')
      throw new Error(`Field "${name}": only ref and enum take a value after the type`);
    const values = type === 'enum' ? arg!.split('|') : undefined;
    if (values && new Set(values).size !== values.length)
      throw new Error(`Field "${name}": a value is listed twice`);
    if (type === 'ref' && !/^[a-z][a-zA-Z0-9]*Id$/.test(name))
      throw new Error(
        `Field "${name}": a ref is named after what it points at, ending in Id (propertyId)`,
      );
    seen.add(name);
    const named = type === 'name' || (type === 'string' && NAMED.test(name));
    return {
      name,
      column: snake(name),
      type: named ? 'string' : (type as FieldType),
      optional: Boolean(optional),
      ...(named ? { named } : {}),
      ...(type === 'ref' ? { ref: arg } : {}),
      ...(values ? { values } : {}),
    };
  });
}
