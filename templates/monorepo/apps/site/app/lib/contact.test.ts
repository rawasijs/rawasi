import { HttpError } from '@rawasi/http';
import { describe, expect, it } from 'vitest';
import { contactErrors, contactMessage, readContactForm, type ContactValues } from './contact';
import { stringsFor } from './i18n';

const words = stringsFor('ar').contact;

const values: ContactValues = {
  name: 'سارة',
  email: '',
  mobile: '0551234567',
  subject: '',
  body: 'أريد عرض سعر',
};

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
    });
  });

  it('sends what was filled, in the page’s language', () => {
    expect(contactMessage(values, '', 'en')).toEqual({
      name: 'سارة',
      mobile: '0551234567',
      body: 'أريد عرض سعر',
      locale: 'en',
    });
    expect(contactMessage(values, 'bot', 'ar')).toMatchObject({ website: 'bot' });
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
      { ...values, body: 'قصير' },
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
      { ...values, name: '', email: 'sara@' },
      words,
    );
    expect(result.fields).toEqual({ name: words.required, email: words.invalidEmail });
  });

  it('asks for an email or a mobile under the email', () => {
    const result = contactErrors(
      refused([{ code: 'CMS_MESSAGE_CONTACT_REQUIRED', field: 'email' }]),
      { ...values, mobile: '' },
      words,
    );
    expect(result).toEqual({ fields: { email: words.replyHint }, form: null, status: 400 });
  });

  it('says so above the form when there were too many, or the API failed', () => {
    expect(contactErrors(refused([{ code: 'TOO_MANY_REQUESTS' }], 429), values, words)).toEqual({
      fields: {},
      form: words.tooMany,
      status: 429,
    });
    const network = new HttpError({ status: 0, code: 'NETWORK_ERROR', message: 'down' });
    expect(contactErrors(network, values, words)).toMatchObject({
      form: words.failed,
      status: 502,
    });
    expect(contactErrors(new Error('boom'), values, words)).toMatchObject({ form: words.failed });
  });
});
