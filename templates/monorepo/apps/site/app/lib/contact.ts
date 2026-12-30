import { isHttpError } from '@rawasi/http';
import type { Locale } from '@rawasi/shared';
import type { CreateCmsMessage } from '@starter/api-types';
import { answerErrors, type Answers } from './forms';
import type { SiteStrings } from './i18n';

/** The contact form's fields, as the API names them. */
export const CONTACT_FIELDS = ['name', 'email', 'mobile', 'subject', 'body'] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];
export type ContactValues = Record<ContactField, string>;

/** What a page's own form asks for (its section's `asks`): the less it does, the more people send it. */
export const FORM_ASKS = {
  short: ['name', 'mobile'],
  message: ['name', 'mobile', 'body'],
  full: ['name', 'mobile', 'email', 'body'],
} as const satisfies Record<string, readonly ContactField[]>;

/** The form a section asks for; the short one for a choice this site does not know. */
export const asksOf = (choice: unknown): readonly ContactField[] =>
  typeof choice === 'string' && Object.hasOwn(FORM_ASKS, choice)
    ? FORM_ASKS[choice as keyof typeof FORM_ASKS]
    : FORM_ASKS.short;

/** The field only robots fill (hidden from people); the API drops a message that has it. */
export const HONEYPOT = 'website';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** A message's number, as the API makes it: all that `?sent=` may bring back. */
export const messageId = (value: string | null | undefined): string | null =>
  value && UUID.test(value) ? value : null;

/** A form as it was posted. */
export interface PostedForm {
  /** What people typed. */
  values: ContactValues;
  /** The robots' field. */
  website: string;
  /** The page whose own form it is; null from the contact page. */
  pageId: string | null;
  /** Which form of the page: the answer is for that one alone. */
  at: string;
  /** Sent by the page's script, which shows the answer in place. */
  inline: boolean;
  /** Under which field to ask for a way to answer. */
  reply: 'email' | 'mobile';
}

export function readContactForm(form: FormData): PostedForm {
  const values: ContactValues = {
    name: text(form, 'name'),
    email: text(form, 'email'),
    mobile: text(form, 'mobile'),
    subject: text(form, 'subject'),
    body: text(form, 'body'),
  };
  const at = text(form, 'at');
  return {
    values,
    website: text(form, HONEYPOT),
    pageId: messageId(text(form, 'pageId')),
    at: /^[\w-]{1,40}$/.test(at) ? at : 'form',
    inline: text(form, 'inline') === '1',
    reply: form.has('email') ? 'email' : 'mobile',
  };
}

/** The message the API receives: empty fields left out, the page and its language with it. */
export function contactMessage(
  { values, website, pageId }: Pick<PostedForm, 'values' | 'website' | 'pageId'>,
  locale: Locale,
): CreateCmsMessage {
  return {
    name: values.name,
    locale,
    ...(values.body ? { body: values.body } : {}),
    ...(values.email ? { email: values.email } : {}),
    ...(values.mobile ? { mobile: values.mobile } : {}),
    ...(values.subject ? { subject: values.subject } : {}),
    ...(pageId ? { pageId } : {}),
    ...(website ? { website } : {}),
  };
}

/** What a form is answered: the message's number, or what was typed and what to correct in it. */
export interface MessageAnswer {
  at: string;
  sent?: string;
  values?: Partial<ContactValues> | Answers;
  errors?: ContactErrors;
}

export interface ContactErrors {
  /** Under each field (a question of the staff's, by its id), in the page's language. */
  fields: Partial<Record<string, string>>;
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

/** What to say above the form when nothing in it can be corrected. */
function sendFailure(error: unknown, words: SiteStrings['contact']): ContactErrors {
  if (!isHttpError(error)) return { fields: {}, form: words.failed, status: 502 };
  if (error.status === 429) return { fields: {}, form: words.tooMany, status: 429 };
  const status = error.status >= 500 ? 502 : error.status || 502;
  return { fields: {}, form: words.failed, status };
}

/** Why the API refused the answers of a form the staff built. */
export function formErrors(error: unknown, words: SiteStrings['contact']): ContactErrors {
  const fields = isHttpError(error) ? answerErrors(error.errors, words) : {};
  return Object.keys(fields).length > 0
    ? { fields, form: null, status: 400 }
    : sendFailure(error, words);
}

/**
 * Why the API refused a message, in the site's words: each field's error under it (the API's own
 * texts are English), a way to answer asked for where the form has one, "too many" above the form.
 */
export function contactErrors(
  error: unknown,
  { values, reply }: Pick<PostedForm, 'values' | 'reply'>,
  words: SiteStrings['contact'],
): ContactErrors {
  if (!isHttpError(error) || error.status === 429) return sendFailure(error, words);
  const fields: ContactErrors['fields'] = {};
  for (const e of error.errors) {
    if (e.code !== 'VALIDATION_ERROR' || !isField(e.field) || fields[e.field]) continue;
    fields[e.field] = wordFor(e.field, e.meta?.rule, values[e.field], words);
  }
  // Said together with the rest, not once the rest is right: the API looks for it last.
  const unanswerable = !values.email && !values.mobile && Object.keys(fields).length > 0;
  if (unanswerable || error.has('CMS_MESSAGE_CONTACT_REQUIRED'))
    fields[reply] = reply === 'email' ? words.replyHint : words.required;
  if (Object.keys(fields).length > 0) return { fields, form: null, status: 400 };
  return sendFailure(error, words);
}
