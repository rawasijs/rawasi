import { isCivilDate, normalizePhone } from '@rawasi/shared';
import { isEmail } from 'class-validator';
import type { FieldKind, FieldRole } from './form-fields';

/** A question as a visitor is asked it, in one language. */
export interface AskedField {
  id: string;
  kind: FieldKind;
  label: string;
  required: boolean;
  options: { value: string; label: string }[];
  role: FieldRole | null;
}
/** An answer as the team reads it: in the words it was asked and chosen in. */
export interface Answer {
  field: string;
  kind: FieldKind;
  label: string;
  value: string;
}
export type AnswerReason =
  | 'required'
  | 'pick-one'
  | 'consent'
  | 'too-long'
  | 'too-short'
  | 'email'
  | 'mobile'
  | 'number'
  | 'date'
  | 'option';

const MAX: Partial<Record<FieldKind, number>> = { textarea: 5000, email: 200, mobile: 30 };
const TEXT_MAX = 300;

/** A consent's label is a sentence: its link's brackets are for the site. */
const plain = (label: string) => label.replace(/[[\]]/g, '');

/** An answer, whatever it was sent as (a form without script sends texts), or why it is refused. */
function readAnswer(f: AskedField, raw: unknown): { value: string } | { reason: AnswerReason } {
  if (f.kind === 'consent') {
    const agreed = raw === true || raw === 'true' || raw === 'yes' || raw === 'on';
    return agreed || !f.required ? { value: agreed ? '✓' : '' } : { reason: 'consent' };
  }
  if (f.kind === 'checkboxes') {
    const given = new Set(
      (Array.isArray(raw) ? raw : [raw]).filter((v) => typeof v === 'string' && v !== ''),
    );
    const chosen = f.options.filter((o) => given.has(o.value));
    if (chosen.length < given.size) return { reason: 'option' };
    if (chosen.length === 0 && f.required) return { reason: 'pick-one' };
    return { value: chosen.map((o) => o.label).join('، ') };
  }
  const text = (typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw : '').trim();
  if (!text) return f.required ? { reason: 'required' } : { value: '' };
  if (text.length > (MAX[f.kind] ?? TEXT_MAX)) return { reason: 'too-long' };
  switch (f.kind) {
    case 'email':
      return isEmail(text) ? { value: text.toLowerCase() } : { reason: 'email' };
    case 'mobile': {
      const mobile = normalizePhone(text);
      return mobile ? { value: mobile } : { reason: 'mobile' };
    }
    case 'number':
      return /^-?\d+(\.\d+)?$/.test(text) ? { value: text } : { reason: 'number' };
    case 'date':
      return isCivilDate(text) ? { value: text } : { reason: 'date' };
    case 'select':
    case 'radio': {
      const option = f.options.find((o) => o.value === text);
      return option ? { value: option.label } : { reason: 'option' };
    }
    default:
      return f.role === 'name' && text.length < 2 ? { reason: 'too-short' } : { value: text };
  }
}

/** A form's answers: those given, in the form's order, and what to correct. */
export function readAnswers(fields: readonly AskedField[], sent: Record<string, unknown>) {
  const answers: Answer[] = [];
  const problems: { field: string; reason: AnswerReason }[] = [];
  for (const f of fields) {
    const read = readAnswer(f, Object.hasOwn(sent, f.id) ? sent[f.id] : undefined);
    if ('reason' in read) problems.push({ field: f.id, reason: read.reason });
    else if (read.value)
      answers.push({ field: f.id, kind: f.kind, label: plain(f.label), value: read.value });
  }
  return { answers, problems };
}

/** What a message is listed, searched and answered by: who, how, what about, and the rest in words. */
export function messageOf(fields: readonly AskedField[], answers: readonly Answer[]) {
  const of = (test: (f: AskedField) => boolean) =>
    answers.find((a) => fields.some((f) => f.id === a.field && test(f)));
  const named = {
    name: of((f) => f.role === 'name'),
    email: of((f) => f.kind === 'email'),
    mobile: of((f) => f.kind === 'mobile'),
    subject: of((f) => f.role === 'subject'),
  };
  const own = new Set(Object.values(named).map((a) => a?.field));
  return {
    name: (named.name ?? named.email ?? named.mobile)?.value.slice(0, 100) ?? '',
    email: named.email?.value ?? null,
    mobile: named.mobile?.value ?? null,
    subject: named.subject?.value.slice(0, 200) ?? null,
    body: answers
      .filter((a) => !own.has(a.field))
      .map((a) => `${a.label}: ${a.value}`)
      .join('\n'),
  };
}
