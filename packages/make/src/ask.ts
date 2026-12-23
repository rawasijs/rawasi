import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseFields, type FieldTypeName } from './fields';

/** One field as the questions collect it, before it becomes `--fields` text. */
export interface FieldAnswer {
  name: string;
  type: FieldTypeName;
  optional: boolean;
  /** For `ref`: the module it points at (`properties`). */
  ref?: string;
  /** For `enum`: its values (`draft`, `sent`). */
  values?: string[];
}

/** What each type means, in a few words, for the type question. */
export const FIELD_TYPE_HINTS: Record<FieldTypeName, string> = {
  string: 'short text, searched',
  name: "a person's or a company's, found in Arabic and in English",
  text: 'long text',
  int: 'a whole number',
  money: 'riyals, kept in halalas',
  boolean: 'yes or no',
  date: 'a day (YYYY-MM-DD)',
  datetime: 'a moment in time',
  uuid: "another record's id",
  mobile: 'a Saudi mobile',
  ref: "another module's record (a foreign key)",
  enum: 'one of a fixed list',
};

/** One field in the shape `--fields` takes: `dueDate:date?`, `kind:enum:a|b`, `ownerId:ref:users`. */
export function fieldToken(f: FieldAnswer): string {
  const arg = f.type === 'ref' ? `:${f.ref}` : f.type === 'enum' ? `:${f.values?.join('|')}` : '';
  return `${f.name}:${f.type}${arg}${f.optional ? '?' : ''}`;
}

/**
 * The answers as `--fields` text, checked by the same rules as the option (a bad one throws
 * with the generator's own message).
 */
export function fieldsText(fields: readonly FieldAnswer[]): string {
  const text = fields.map(fieldToken).join(' ');
  parseFields(text);
  return text;
}

/** Whether `name` is a field name the generator takes on its own (camelCase, not a reserved one). */
export function fieldNameProblem(name: string, taken: readonly string[]): string | undefined {
  if (!/^[a-z][a-zA-Z0-9]*$/.test(name)) return 'camelCase: dueDate, isPaid, customerId';
  if (['id', 'createdAt', 'updatedAt'].includes(name)) return `${name} is added for you`;
  if (taken.includes(name)) return `${name} is already a field`;
  return undefined;
}

/** `"draft, sent  paid"` → `['draft', 'sent', 'paid']`: an enum's values as typed. */
export function enumValues(text: string): string[] {
  return text
    .split(/[\s,|]+/)
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

/** The project's API folder from where the command runs: apps/api itself, or the monorepo's. */
export function apiRoot(cwd: string): string | undefined {
  for (let d = cwd; ; d = dirname(d)) {
    if (existsSync(join(d, 'src/app.module.ts')) && existsSync(join(d, 'prisma'))) return d;
    if (existsSync(join(d, 'apps/api/src/app.module.ts'))) return join(d, 'apps/api');
    if (dirname(d) === d) return undefined;
  }
}

/** The API's modules (`src/modules/<name>`), in order: what a job or a ref can point at. */
export function apiModules(api: string): string[] {
  const dir = join(api, 'src/modules');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => statSync(join(dir, n)).isDirectory())
    .sort();
}

/** Arabic labels as `make:page --labels-ar` takes them: `number=رقم الفاتورة, amount=المبلغ`. */
export function labelsText(labels: Readonly<Record<string, string>>): string | undefined {
  const pairs = Object.entries(labels)
    .map(([field, label]) => [field, label.trim()] as const)
    .filter(([, label]) => label !== '');
  for (const [field, label] of pairs)
    if (label.includes(','))
      throw new Error(`The label of ${field} has a comma: write it without one`);
  return pairs.length ? pairs.map(([f, l]) => `${f}=${l}`).join(', ') : undefined;
}
