import type { CmsForm, FormField } from '@starter/api-types';
import type { IconName } from '@/components/Icon';
import { localized, usually, wordsOf, type Words } from '../words';

export type FieldKind = FormField['kind'];
type Option = NonNullable<FormField['options']>[number];

/** The kinds in the order they are offered, each with its icon. */
export const KIND_ICONS: Record<FieldKind, IconName> = {
  text: 'edit',
  textarea: 'post',
  mobile: 'mobile',
  email: 'mail',
  select: 'down',
  radio: 'check',
  checkboxes: 'list',
  number: 'hash',
  date: 'calendar',
  consent: 'lock',
};
export const KINDS = Object.keys(KIND_ICONS) as FieldKind[];

/** A question while it is changed. Its `id` is kept for good: what visitors answer is known by it. */
export interface Question {
  id: string;
  kind: FieldKind;
  label: Words;
  hint: Words;
  placeholder: Words;
  required: boolean;
  width: 'full' | 'half';
  role: '' | 'name' | 'subject';
  options: { id: string; label: Words }[];
}

export const isChoice = (kind: FieldKind) =>
  kind === 'select' || kind === 'radio' || kind === 'checkboxes';
/** Whether it is typed: it may show an example inside it. */
export const isTyped = (kind: FieldKind) =>
  !isChoice(kind) && kind !== 'consent' && kind !== 'date';

const BLANK: Words = { ar: '', en: '' };
const newId = (letter: string) => `${letter}${crypto.randomUUID().slice(0, 8)}`;
export const newOption = () => ({ id: newId('o'), label: BLANK });
export const newQuestion = (over: Partial<Question> = {}): Question => ({
  ...{ id: newId('q'), kind: 'text', label: BLANK, hint: BLANK, placeholder: BLANK },
  ...{ required: true, width: 'full', role: '', options: [] },
  ...over,
});

/** What a new form starts with: who, how to answer them, and what they want. */
export const FIRST = (): Question[] => [
  newQuestion({ role: 'name', label: usually((s) => s.contact.name) }),
  newQuestion({ kind: 'mobile', label: usually((s) => s.contact.mobile) }),
  newQuestion({ kind: 'textarea', required: false, label: usually((s) => s.contact.body) }),
];
export const SEND = usually((s) => s.contact.request);
export const THANKS = usually((s) => s.contact.requested);

export const questionsOf = (fields: CmsForm['fields']): Question[] =>
  fields.map((f) => ({
    ...{ id: f.id, kind: f.kind, required: f.required, width: f.width ?? 'full' },
    label: wordsOf(f.label),
    hint: wordsOf(f.hint),
    placeholder: wordsOf(f.placeholder),
    role: f.role ?? '',
    options: (f.options ?? []).map((o) => ({ id: o.value, label: wordsOf(o.label) })),
  }));

const said = (words: Words) => localized(words) ?? { ar: '', en: null };

export const fieldsOf = (questions: readonly Question[]): FormField[] =>
  questions.map((q) => ({
    ...{ id: q.id, kind: q.kind, required: q.required, width: q.width },
    label: said(q.label),
    hint: localized(q.hint),
    placeholder: isTyped(q.kind) ? localized(q.placeholder) : null,
    role: q.kind === 'text' ? q.role || null : null,
    options: isChoice(q.kind)
      ? q.options.map((o): Option => ({ value: o.id, label: said(o.label) }))
      : [],
  }));

/** What a question still lacks: a key of `cms.forms.lacks`. */
export function lackOf(q: Question): 'label' | 'options' | null {
  if (!q.label.ar.trim()) return 'label';
  if (isChoice(q.kind) && (q.options.length === 0 || q.options.some((o) => !o.label.ar.trim())))
    return 'options';
  return null;
}

/** Whether whoever answers can be answered: an email or a mobile is required. */
export const canBeAnswered = (questions: readonly Question[]) =>
  questions.some((q) => (q.kind === 'email' || q.kind === 'mobile') && q.required);
