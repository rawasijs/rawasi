import { HttpError } from '@rawasi/http';
import { describe, expect, it } from 'vitest';
import { fieldError, messageFor } from './errors';

const errors = { generic: 'Something went wrong', ROLE_IN_USE: 'The role is held' };
const err = (code: string, message = 'Server says', field?: string) =>
  new HttpError({
    status: 409,
    code,
    message,
    errors: [{ code, message, ...(field ? { field } : {}) }],
  });

describe('messageFor', () => {
  it('says the app’s own words for a code it knows', () => {
    expect(messageFor(err('ROLE_IN_USE'), errors)).toBe('The role is held');
  });

  it('falls back to the server’s message, then to the generic line', () => {
    expect(messageFor(err('SOMETHING_NEW', 'رسالة الخادم'), errors)).toBe('رسالة الخادم');
    expect(messageFor(new Error('boom'), errors)).toBe('Something went wrong');
  });
});

describe('fieldError', () => {
  it('finds the message for one field', () => {
    expect(fieldError(err('VALIDATION_ERROR', 'email must be an email', 'email'), 'email')).toBe(
      'email must be an email',
    );
    expect(fieldError(new Error('x'), 'email')).toBeUndefined();
  });
});
