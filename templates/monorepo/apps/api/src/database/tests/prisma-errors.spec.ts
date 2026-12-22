import { describe, expect, it } from 'vitest';
import { Prisma } from '../../generated/prisma';
import {
  isForeignKeyViolation,
  isRawConstraintViolation,
  isUniqueViolation,
  uniqueViolationFields,
} from '../prisma-errors';

const error = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('', { code, clientVersion: '6', meta });

describe('prisma errors', () => {
  it('tells a refused copy from a refused reference', () => {
    expect(isUniqueViolation(error('P2002'))).toBe(true);
    expect(isUniqueViolation(error('P2003'))).toBe(false);
    expect(isForeignKeyViolation(error('P2003'))).toBe(true);
    expect(isForeignKeyViolation(new Error('P2003'))).toBe(false);
  });

  it('names what a unique index refused: its columns, or on MySQL its own name', () => {
    expect(uniqueViolationFields(error('P2002', { target: ['locale', 'slug'] }))).toContain('slug');
    expect(
      uniqueViolationFields(error('P2002', { target: 'cms_pages_locale_slug_key' })),
    ).toContain('slug');
    expect(uniqueViolationFields(error('P2003', { target: ['slug'] }))).toBe('');
  });

  it('knows a constraint refused raw SQL, by either engine’s codes', () => {
    for (const code of ['23505', '23503', '23502', '23514', '1062', '1452', '1451', '1048', '3819'])
      expect(isRawConstraintViolation(error('P2010', { code })), code).toBe(true);
    for (const code of ['42P01', '1146', '1064', '22P02', '123'])
      expect(isRawConstraintViolation(error('P2010', { code })), code).toBe(false);
    expect(isRawConstraintViolation(error('P2002', { code: '23505' }))).toBe(false);
  });
});
