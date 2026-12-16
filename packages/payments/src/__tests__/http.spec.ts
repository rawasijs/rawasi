import { describe, expect, it } from 'vitest';
import {
  callProvider,
  decimalToMinor,
  fullName,
  header,
  phoneText,
  requireDetails,
  riyadhDayMonthYear,
  sameSecret,
  saudiMobileParts,
} from '../http';
import { fakeFetch, unreachable } from './fake-fetch';

/** What every driver shares: one way to call a provider, and to read what comes back. */

describe('a call to a provider', () => {
  it('sends JSON or a form, and hands back any answer that is not a failure to answer', async () => {
    const f = fakeFetch({ status: 400, body: { message: 'no' } }, { body: { ok: true } });
    await expect(callProvider('p', f, 'https://p.example/a', { json: { a: 1 } })).resolves.toEqual({
      status: 400,
      ok: false,
      body: { message: 'no' },
    });
    expect(f.calls[0]).toMatchObject({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"a":1}',
    });
    await callProvider('p', f, 'https://p.example/b', { form: new URLSearchParams({ a: '1' }) });
    expect(f.calls[1]).toMatchObject({
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'a=1',
    });
  });

  it('turns refused credentials, a busy provider and a failing one into what they mean', async () => {
    const said = (body: unknown) => (body as { message?: string }).message;
    await expect(
      callProvider('p', fakeFetch({ status: 401, body: { message: 'bad key' } }), 'u', {
        credentials: 'the key',
        said,
      }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
      message: 'p: refused the key (HTTP 401, bad key)',
    });
    await expect(callProvider('p', fakeFetch({ status: 429 }), 'u')).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_UNREACHABLE',
      retriable: true,
    });
    await expect(
      callProvider('p', fakeFetch({ status: 502 }), 'u', { noAnswer: 'REFUND_OUTCOME_UNKNOWN' }),
    ).rejects.toMatchObject({
      code: 'REFUND_OUTCOME_UNKNOWN',
      message: 'p: failed (HTTP 502)',
    });
    await expect(callProvider('p', fakeFetch(unreachable()), 'u')).rejects.toMatchObject({
      message: 'p: unreachable',
    });
  });

  it('reads a body that is not JSON as none', async () => {
    const fetchImpl = (() => Promise.resolve(new Response('<html>'))) as unknown as typeof fetch;
    await expect(callProvider('p', { fetch: fetchImpl }, 'u')).resolves.toMatchObject({
      body: null,
      ok: true,
    });
  });
});

describe('reading what a provider sends', () => {
  it('finds headers in any case, and compares secrets in full', () => {
    expect(header({ 'X-Auth-Key': ['a', 'b'] }, 'x-auth-key')).toBe('a');
    expect(header({}, 'x')).toBeUndefined();
    expect(sameSecret('abc', 'abc')).toBe(true);
    expect(sameSecret('abc', 'abd')).toBe(false);
    expect(sameSecret('abc', 'abcd')).toBe(false);
    expect(sameSecret(undefined, undefined)).toBe(false);
    expect(sameSecret('', '')).toBe(false);
  });

  it('turns a provider’s decimal into minor units, without floats', () => {
    expect(decimalToMinor(224.5, 'SAR')).toBe(22_450);
    expect(decimalToMinor('1.250', 'KWD')).toBe(1_250);
    expect(decimalToMinor('x', 'SAR')).toBeUndefined();
    expect(decimalToMinor(1, undefined)).toBeUndefined();
  });
});

describe('the payer, as providers take them', () => {
  it('writes a Saudi mobile as E.164, and splits it where a provider wants the parts', () => {
    expect(phoneText(' 055 123 4567 ')).toBe('+966551234567');
    expect(phoneText('+971501234567')).toBe('+971501234567');
    expect(phoneText('  ')).toBeUndefined();
    expect(saudiMobileParts('0551234567')).toEqual({ countryCode: '966', number: '551234567' });
    expect(saudiMobileParts('+971501234567')).toBeNull();
  });

  it('joins the payer’s name, and dates an instant by Riyadh’s calendar', () => {
    expect(fullName({ givenName: ' Noura ', surname: 'Alqahtani' })).toBe('Noura Alqahtani');
    expect(fullName({})).toBeUndefined();
    expect(riyadhDayMonthYear('2025-02-28T21:30:00Z')).toBe('01-03-2025');
  });

  it('names everything missing at once', () => {
    expect(() => requireDetails('p', [false, 'returnUrl', 'a phone'])).toThrow(
      'p: needs returnUrl, a phone',
    );
    expect(() => requireDetails('p', [false])).not.toThrow();
  });
});
