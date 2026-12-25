import { HttpError } from '@rawasi/http';
import { describe, expect, it } from 'vitest';
import {
  asksOf,
  contactErrors,
  contactMessage,
  FORM_ASKS,
  messageId,
  readContactForm,
  type ContactValues,
} from './contact';
import { stringsFor } from './i18n';

const words = stringsFor('ar').contact;

const values: ContactValues = {
  name: 'سارة',
  email: '',
  mobile: '0551234567',
  subject: '',
  body: 'أريد عرض سعر',
};
const PAGE = '8369049f-b137-4db4-be7e-9d2171edb5e5';

/** The API's refusal, field by field, as `@rawasi/http` reads it. */
const refused = (errors: { code: string; field?: string; rule?: string }[], status = 400) =>
  HttpError.fromBody(status, {
    statusCode: status,
    error: 'Bad Request',
    message: 'x',
    errors: errors.map((e) => ({
      code: e.code,
      field: e.field,
      message: 'in English',
      ...(e.rule ? { meta: { rule: e.rule } } : {}),
    })),
    timestamp: '2026-12-16T09:00:00.000Z',
    path: '/api/v1/site/messages',
    requestId: 'r1',
  });

describe('the contact form', () => {
  it('reads the posted fields trimmed, and the robots’ field apart', () => {
    const form = new FormData();
    form.set('name', '  سارة ');
    form.set('mobile', '0551234567');
    form.set('body', ' مرحبًا بكم ');
    form.set('website', 'http://spam.example');
    expect(readContactForm(form)).toEqual({
      values: { name: 'سارة', email: '', mobile: '0551234567', subject: '', body: 'مرحبًا بكم' },
      website: 'http://spam.example',
      pageId: null,
      at: 'form',
      inline: false,
      reply: 'mobile',
    });
  });

  it('reads which page’s form it is, and takes no other shape for it', () => {
    const form = new FormData();
    form.set('at', 'form-3-data');
    form.set('pageId', PAGE);
    form.set('inline', '1');
    form.set('email', '');
    expect(readContactForm(form)).toMatchObject({
      ...{ at: 'form-3-data', pageId: PAGE, inline: true, reply: 'email' },
    });
    form.set('at', '"><script>');
    form.set('pageId', '../users');
    expect(readContactForm(form)).toMatchObject({ at: 'form', pageId: null });
  });

  it('asks for what the section says, and for little when it says nothing known', () => {
    expect(asksOf('full')).toBe(FORM_ASKS.full);
    for (const unknown of ['toString', '', null, 3]) expect(asksOf(unknown)).toBe(FORM_ASKS.short);
  });

  it('brings back only a message’s number', () => {
    expect(messageId(PAGE)).toBe(PAGE);
    for (const other of ['1', `${PAGE}<b>`, '', null, undefined])
      expect(messageId(other)).toBeNull();
  });

  it('sends what was filled, in the page’s language', () => {
    expect(contactMessage({ values, website: '', pageId: null }, 'en')).toEqual({
      name: 'سارة',
      mobile: '0551234567',
      body: 'أريد عرض سعر',
      locale: 'en',
    });
    const request = { ...values, body: '' };
    expect(contactMessage({ values: request, website: 'bot', pageId: PAGE }, 'ar')).toEqual({
      ...{ name: 'سارة', mobile: '0551234567', locale: 'ar', pageId: PAGE, website: 'bot' },
    });
  });

  it('puts each field’s error under it, in the site’s words', () => {
    const result = contactErrors(
      refused([
        { code: 'VALIDATION_ERROR', field: 'name', rule: 'minLength' },
        { code: 'VALIDATION_ERROR', field: 'mobile', rule: 'isSaudiMobile' },
        { code: 'VALIDATION_ERROR', field: 'body', rule: 'minLength' },
        { code: 'VALIDATION_ERROR', field: 'body', rule: 'isString' },
        { code: 'VALIDATION_ERROR', field: 'subject', rule: 'maxLength' },
      ]),
      { values: { ...values, body: 'قصير' }, reply: 'email' },
      words,
    );
    expect(result).toEqual({
      fields: {
        name: words.shortName,
        mobile: words.invalidMobile,
        body: words.shortBody,
        subject: words.tooLong,
      },
      form: null,
      status: 400,
    });
  });

  it('asks for a field left empty, and a valid email', () => {
    const result = contactErrors(
      refused([
        { code: 'VALIDATION_ERROR', field: 'name', rule: 'minLength' },
        { code: 'VALIDATION_ERROR', field: 'email', rule: 'isEmail' },
      ]),
      { values: { ...values, name: '', email: 'sara@' }, reply: 'email' },
      words,
    );
    expect(result.fields).toEqual({ name: words.required, email: words.invalidEmail });
  });

  it('asks for an email or a mobile under the email', () => {
    const result = contactErrors(
      refused([{ code: 'CMS_MESSAGE_CONTACT_REQUIRED', field: 'email' }]),
      { values: { ...values, mobile: '' }, reply: 'email' },
      words,
    );
    expect(result).toEqual({ fields: { email: words.replyHint }, form: null, status: 400 });
  });

  it('asks for the number itself where the form has no email', () => {
    const nothing = { ...values, name: '', mobile: '' };
    const noName = { code: 'VALIDATION_ERROR', field: 'name', rule: 'minLength' };
    // The API looks for a way to answer once the rest is right: the form asks for both at once.
    expect(
      contactErrors(refused([noName]), { values: nothing, reply: 'mobile' }, words).fields,
    ).toEqual({ name: words.required, mobile: words.required });
    expect(
      contactErrors(refused([noName]), { values: { ...values, name: '' }, reply: 'mobile' }, words)
        .fields,
    ).toEqual({ name: words.required });
  });

  it('says so above the form when there were too many, or the API failed', () => {
    const form = { values, reply: 'email' } as const;
    expect(contactErrors(refused([{ code: 'TOO_MANY_REQUESTS' }], 429), form, words)).toEqual({
      fields: {},
      form: words.tooMany,
      status: 429,
    });
    const network = new HttpError({ status: 0, code: 'NETWORK_ERROR', message: 'down' });
    expect(contactErrors(network, form, words)).toMatchObject({
      form: words.failed,
      status: 502,
    });
    expect(contactErrors(new Error('boom'), form, words)).toMatchObject({ form: words.failed });
  });
});
