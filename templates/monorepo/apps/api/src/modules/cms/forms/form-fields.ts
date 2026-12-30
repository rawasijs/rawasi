import type { Prisma } from '../../../generated/prisma';

/** What a question of a form is. */
export const FIELD_KINDS = [
  'text',
  'email',
  'mobile',
  'textarea',
  'number',
  'date',
  'select',
  'radio',
  'checkboxes',
  'consent',
] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

/** The kinds a person picks from a list. */
const CHOICE_KINDS: readonly FieldKind[] = ['select', 'radio', 'checkboxes'];
export const isChoice = (kind: FieldKind) => CHOICE_KINDS.includes(kind);

/** A text question that names the message: who sent it, or what it is about. */
export const FIELD_ROLES = ['name', 'subject'] as const;
export type FieldRole = (typeof FIELD_ROLES)[number];

export const FIELD_WIDTHS = ['full', 'half'] as const;
export type FieldWidth = (typeof FIELD_WIDTHS)[number];

export const FIELDS_MAX = 30;
export const OPTIONS_MAX = 60;

export interface Text {
  ar: string;
  en?: string | null;
}
export interface FieldOption {
  value: string;
  label: Text;
}
export interface FormField {
  id: string;
  kind: FieldKind;
  label: Text;
  hint: Text | null;
  placeholder: Text | null;
  required: boolean;
  width: FieldWidth;
  options: FieldOption[];
  role: FieldRole | null;
}

export type FieldProblem =
  | 'id-invalid'
  | 'id-taken'
  | 'options-required'
  | 'option-taken'
  | 'role-taken'
  | 'contact-required';

/** A question's id: what its answer is sent by (`answers.city`). */
const FIELD_ID = /^[a-z][a-z0-9_-]{0,39}$/i;

/** What is wrong with a form's questions: each with its path (`fields.2.options`). */
export function fieldProblems(fields: readonly FormField[]) {
  const problems: { field: string; reason: FieldProblem }[] = [];
  const ids = new Set<string>();
  const roles = new Set<FieldRole>();
  fields.forEach((f, i) => {
    const at = (name: string, reason: FieldProblem) =>
      problems.push({ field: `fields.${i}.${name}`, reason });
    if (!FIELD_ID.test(f.id)) at('id', 'id-invalid');
    else if (ids.has(f.id)) at('id', 'id-taken');
    ids.add(f.id);
    if (isChoice(f.kind)) {
      if (f.options.length === 0) at('options', 'options-required');
      if (new Set(f.options.map((o) => o.value)).size < f.options.length)
        at('options', 'option-taken');
    }
    if (f.kind === 'text' && f.role) {
      if (roles.has(f.role)) at('role', 'role-taken');
      roles.add(f.role);
    }
  });
  // Nobody can be answered without one of them.
  if (!fields.some((f) => (f.kind === 'email' || f.kind === 'mobile') && f.required))
    problems.push({ field: 'fields', reason: 'contact-required' });
  return problems;
}

/** A question as it is stored: only what its kind reads. */
export function cleanField(f: FormField): FormField {
  return {
    id: f.id,
    kind: f.kind,
    label: f.label,
    hint: f.hint ?? null,
    placeholder: isChoice(f.kind) || f.kind === 'consent' ? null : (f.placeholder ?? null),
    required: f.required,
    width: f.width,
    options: isChoice(f.kind) ? f.options : [],
    role: f.kind === 'text' ? (f.role ?? null) : null,
  };
}

export const readFields = (stored: Prisma.JsonValue): FormField[] =>
  (Array.isArray(stored) ? stored : []) as unknown as FormField[];
