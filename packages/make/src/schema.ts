import { MakeError } from './write';

/** One field line of a Prisma model, as far as fixtures need it. */
export interface ModelField {
  name: string;
  type: string;
  list: boolean;
  optional: boolean;
  attrs: string;
}

export interface Model {
  name: string;
  /** The table (`@@map`), or the model's name. */
  table: string;
  fields: ModelField[];
  /** The block's text, as found. */
  text: string;
}

const FIELD = /^\s{2}(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/;

/** Every `model` block of a schema (enums, generators and comments are skipped). */
export function parseModels(schema: string): Model[] {
  return [...schema.matchAll(/^model (\w+) \{\n([\s\S]*?)\n\}/gm)].map((m) => {
    const body = m[2]!;
    const fields = body
      .split('\n')
      .filter((l) => !/^\s*(\/\/|@@)/.test(l))
      .map((l) => FIELD.exec(l))
      .filter((x): x is RegExpExecArray => x !== null)
      .map(([, name, type, list, optional, attrs]) => ({
        name: name!,
        type: type!,
        list: Boolean(list),
        optional: Boolean(optional),
        attrs: attrs ?? '',
      }));
    return {
      name: m[1]!,
      table: /@@map\("([^"]+)"\)/.exec(body)?.[1] ?? m[1]!,
      fields,
      text: m[0],
    };
  });
}

/** Every `enum` block of a schema: its name and values, in order. */
export function parseEnums(schema: string): Map<string, string[]> {
  return new Map(
    [...schema.matchAll(/^enum (\w+) \{\n([\s\S]*?)\n\}/gm)].map((m) => [
      m[1]!,
      m[2]!
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('//') && !l.startsWith('@@'))
        .map((l) => l.split(/\s/)[0]!),
    ]),
  );
}

/** Sample values a test can create a record with, by Prisma scalar. */
const SAMPLE: Record<string, (field: string, model: string) => string> = {
  // Unique columns (an email, a name) get values no other fixture uses.
  String: (f, m) => `'${m}-${f}-' + Math.random().toString(36).slice(2, 10)`,
  Int: () => '1',
  BigInt: () => '1n',
  Float: () => '1',
  Decimal: () => "'1'",
  Boolean: () => 'true',
  DateTime: () => "new Date('2026-01-15T00:00:00.000Z')",
  Json: () => '{}',
};

const camel = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * TypeScript lines that create one record of each of `wanted` and of every model those require
 * first (once each), for an e2e test (`prisma` in scope). Returns the lines and, per wanted
 * model, the variable holding its record. `given` names records the test has already (the test
 * organization, one of its people), used instead of making one; `suffix` ends each variable's
 * name (`propertyFixture`).
 */
export function fixtures(
  models: Model[],
  wanted: string[],
  enumValues: Map<string, string[]> = new Map(),
  given: Record<string, string> = {},
  suffix = 'Fixture',
): { lines: string[]; variables: string[] } {
  const made = new Map<string, string>(Object.entries(given));
  const lines: string[] = [];
  const build = (name: string, path: string[]): string => {
    if (made.has(name)) return made.get(name)!;
    if (path.includes(name))
      throw new MakeError(`Cannot build test records: ${[...path, name].join(' → ')} is a cycle`);
    const m = models.find((x) => x.name === name);
    if (!m) throw new MakeError(`Model ${name} is not in prisma/schema.prisma`);
    const relations = m.fields.filter((f) => f.attrs.includes('@relation(') && !f.list);
    const fkOf = new Map<string, ModelField>();
    for (const r of relations) {
      const fk = /fields:\s*\[(\w+)\]/.exec(r.attrs)?.[1];
      if (fk) fkOf.set(fk, r);
    }
    const data: string[] = [];
    for (const f of m.fields) {
      if (f.list || f.optional || /@default\(|@updatedAt|@id\b/.test(f.attrs)) continue;
      if (f.attrs.includes('@relation(')) continue;
      const rel = fkOf.get(f.name);
      if (rel) {
        data.push(`${f.name}: ${build(rel.type, [...path, name])}.id`);
        continue;
      }
      const firstValue = enumValues.get(f.type)?.[0];
      const sample = firstValue ? () => `'${firstValue}'` : SAMPLE[f.type];
      if (!sample)
        throw new MakeError(
          `Cannot build a test ${name}: field ${f.name} is a ${f.type}, a type the generator does not know; add it to the e2e spec by hand`,
        );
      data.push(`${f.name}: ${sample(f.name, name)}`);
    }
    const variable = `${camel(name)}${suffix}`;
    lines.push(
      `const ${variable} = await prisma.${camel(name)}.create({ data: { ${data.join(', ')} } });`,
    );
    made.set(name, variable);
    return variable;
  };
  const variables = wanted.map((w) => build(w, []));
  return { lines, variables };
}
