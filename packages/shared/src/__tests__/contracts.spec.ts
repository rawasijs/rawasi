import { describe, expect, it } from 'vitest';
import { fieldErrors, findError, isApiErrorBody, type ApiErrorBody } from '../errors';
import { hasNextPage, pageOffset, paginated } from '../pagination';
import { isLocale, localeDirection, pickLocalized } from '../locale';

const body: ApiErrorBody = {
  statusCode: 400,
  error: 'BAD_REQUEST',
  message: 'email must be an email',
  errors: [
    { code: 'VALIDATION_ERROR', field: 'email', message: 'email must be an email' },
    { code: 'VALIDATION_ERROR', field: 'email', message: 'second message' },
    { code: 'ALREADY_EXISTS', field: 'phone', message: 'phone is taken' },
  ],
  timestamp: '2026-12-14T00:00:00.000Z',
  path: '/api/users',
  requestId: 'r1',
};

describe('error contract', () => {
  it('recognizes an error body', () => {
    expect(isApiErrorBody(body)).toBe(true);
    expect(isApiErrorBody({ message: 'x' })).toBe(false);
  });
  it('finds an error by code', () => {
    expect(findError(body, 'ALREADY_EXISTS')?.field).toBe('phone');
  });
  it('maps the first message per field', () => {
    expect(fieldErrors(body)).toEqual({ email: 'email must be an email', phone: 'phone is taken' });
  });
});

describe('pagination', () => {
  it('builds { data, meta }', () => {
    expect(paginated(['a'], 41, 2, 20)).toEqual({
      data: ['a'],
      meta: { total: 41, page: 2, limit: 20, totalPages: 3 },
    });
  });
  it('computes offsets and next page', () => {
    expect(pageOffset(3, 20)).toBe(40);
    expect(hasNextPage({ total: 41, page: 3, limit: 20, totalPages: 3 })).toBe(false);
  });
});

describe('locale', () => {
  it('knows the supported locales and their direction', () => {
    expect(isLocale('ar')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(localeDirection('ar')).toBe('rtl');
  });
  it('falls back to Arabic when English is missing', () => {
    expect(pickLocalized({ ar: 'مرحبا', en: null }, 'en')).toBe('مرحبا');
  });
});
