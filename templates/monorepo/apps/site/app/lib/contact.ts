import { isHttpError } from '@rawasi/http';
import type { Locale } from '@rawasi/shared';
import type { CreateCmsMessage } from '@starter/api-types';
import type { SiteStrings } from './i18n';

/** The contact form's fields, as the API names them. */
export const CONTACT_FIELDS = ['name', 'email', 'mobile', 'subject', 'body'] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];
export type ContactValues = Record<ContactField, string>;

/** The field only robots fill (hidden from people); the API drops a message that has it. */
export const HONEYPOT = 'website';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
};

/** The form as it was posted: what people typed, and the robots' field. */
export function readContactForm(form: FormData): { values: ContactValues; website: string } {
  const values: ContactValues = {
    name: text(form, 'name'),
    email: text(form, 'email'),
    mobile: text(form, 'mobile'),
    subject: text(form, 'subject'),
    body: text(form, 'body'),
  };
  return { values, website: text(form, HONEYPOT) };
}

/** The message the API receives: empty fields left out, the page's language with it. */
export function contactMessage(
  values: ContactValues,
  website: string,
  locale: Locale,
): CreateCmsMessage {
  return {
    name: values.name,
    body: values.body,
    locale,
    ...(values.email ? { email: values.email } : {}),
    ...(values.mobile ? { mobile: values.mobile } : {}),
    ...(values.subject ? { subject: values.subject } : {}),
    ...(website ? { website } : {}),
  };
}

export interface ContactErrors {
  /** Under each field, in the page's language. */
  fields: Partial<Record<ContactField, string>>;
  /** Above the form: too many messages, or the message could not be sent. */
  form: string | null;
  /** The answer's status: 400 for what to correct, 429, or 502 when the API failed. */
  status: number;
}

const isField = (field: string | undefined): field is ContactField =>
  (CONTACT_FIELDS as readonly string[]).includes(field ?? '');

/** The site's words for a rule the API refused a field by (`meta.rule`, class-validator's). */
function wordFor(
  field: ContactField,
  rule: unknown,
  value: string,
  words: SiteStrings['contact'],
): string {
  if (rule === 'maxLength') return words.tooLong;
  if (field === 'email') return words.invalidEmail;
  if (field === 'mobile') return words.invalidMobile;
  if (field === 'name' || field === 'body') {
    if (!value) return words.required;
    if (rule === 'minLength') return field === 'name' ? words.shortName : words.shortBody;
  }
  return words.invalid;
}

/**
 * Why the API refused a message, in the site's words: each field's error under it (the API's own
 * texts are English), "leave an email or a mobile" under the email, "too many" above the form.
 */
export function contactErrors(
  error: unknown,
  values: ContactValues,
  words: SiteStrings['contact'],
): ContactErrors {
  if (!isHttpError(error)) return { fields: {}, form: words.failed, status: 502 };
  if (error.status === 429) return { fields: {}, form: words.tooMany, status: 429 };
  const fields: ContactErrors['fields'] = {};
  if (error.has('CMS_MESSAGE_CONTACT_REQUIRED')) fields.email = words.replyHint;
  for (const e of error.errors) {
    if (e.code !== 'VALIDATION_ERROR' || !isField(e.field) || fields[e.field]) continue;
    fields[e.field] = wordFor(e.field, e.meta?.rule, values[e.field], words);
  }
  if (Object.keys(fields).length > 0) return { fields, form: null, status: 400 };
  return {
    fields: {},
    form: words.failed,
    status: error.status >= 500 ? 502 : error.status || 502,
  };
}
