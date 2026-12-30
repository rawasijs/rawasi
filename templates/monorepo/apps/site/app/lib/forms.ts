import type { SiteStrings } from './i18n';

/**
 * The forms the staff build (`/cms/forms`): the admin says what each asks, the API checks the
 * answers. These are the names a form's page and its `action` say to each other.
 */

/** Which form was sent; the site's own forms send none. */
export const FORM_ID = 'form';
/** Before a question's id, in its field's name: apart from the form's own hidden fields. */
const ANSWER = 'answers.';
/** After it, where many may be chosen. */
const LIST = '[]';
export const answerName = (field: string, many = false) => `${ANSWER}${field}${many ? LIST : ''}`;

export type Answers = Record<string, string | string[]>;

/** The answers as they were posted, by question. */
export function readAnswers(form: FormData): Answers {
  const answers: Answers = {};
  for (const name of new Set(form.keys())) {
    if (!name.startsWith(ANSWER)) continue;
    const texts = form.getAll(name).filter((v) => typeof v === 'string');
    if (name.endsWith(LIST)) answers[name.slice(ANSWER.length, -LIST.length)] = texts;
    else answers[name.slice(ANSWER.length)] = texts[0] ?? '';
  }
  return answers;
}

/** The API's reasons for refusing an answer (`meta.reason`), in the site's words. */
const REASONS = {
  required: 'required',
  'pick-one': 'pickOne',
  consent: 'consentRequired',
  'too-long': 'tooLong',
  'too-short': 'shortName',
  email: 'invalidEmail',
  mobile: 'invalidMobile',
  number: 'invalidNumber',
  date: 'invalidDate',
} as const satisfies Record<string, keyof SiteStrings['contact']>;

/** Under each question refused, by its id. */
export function answerErrors(
  errors: readonly { code: string; field?: string; meta?: Record<string, unknown> }[],
  words: SiteStrings['contact'],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { code, field, meta } of errors) {
    if (code !== 'CMS_ANSWER_INVALID' || !field?.startsWith(ANSWER)) continue;
    const reason = meta?.reason;
    const known = typeof reason === 'string' && Object.hasOwn(REASONS, reason);
    out[field.slice(ANSWER.length)] ??= known
      ? words[REASONS[reason as keyof typeof REASONS]]
      : words.invalid;
  }
  return out;
}
