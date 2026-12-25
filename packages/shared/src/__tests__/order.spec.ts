import { describe, expect, it } from 'vitest';
import {
  ARABIC_COLLATION_SQL,
  arabicPlural,
  compareArabic,
  cutText,
  formatCount,
  truncateText,
} from '../order';

describe('compareArabic', () => {
  it('sorts as people read, where .sort() goes by code point', () => {
    const names = ['احمد', 'أحمد', 'إبراهيم', 'ابراهيم', 'آمنة', 'بدر', '10', '9', 'Zaid', 'adam'];
    expect([...names].sort(compareArabic)).toEqual([
      '9',
      '10',
      'آمنة',
      'إبراهيم',
      'ابراهيم',
      'أحمد',
      'احمد',
      'بدر',
      'adam',
      'Zaid',
    ]);
  });
  it('gives Postgres the same order through rawasi_ar', () => {
    expect(ARABIC_COLLATION_SQL).toContain("provider = icu, locale = 'ar-u-kn'");
  });
});

describe('arabicPlural and formatCount', () => {
  const DAYS = {
    one: 'يوم واحد',
    two: 'يومان',
    few: '{n} أيام',
    many: '{n} يومًا',
    other: '{n} يوم',
  };
  it('follows the Arabic categories', () => {
    expect([0, 1, 2, 3, 10, 11, 99, 100, 101, 103, 111].map(arabicPlural)).toEqual([
      'zero',
      'one',
      'two',
      'few',
      'few',
      'many',
      'many',
      'other',
      'other',
      'few',
      'many',
    ]);
  });
  it('says the number with its noun', () => {
    expect([1, 2, 3, 11, 100, 1500].map((n) => formatCount(n, DAYS))).toEqual([
      'يوم واحد',
      'يومان',
      '3 أيام',
      '11 يومًا',
      '100 يوم',
      '1,500 يوم',
    ]);
    expect(formatCount(0, { zero: 'لا أيام', other: '{n} يوم' })).toBe('لا أيام');
    expect(formatCount(0, DAYS)).toBe('0 يوم');
    expect(formatCount(1, { one: '{n} day', other: '{n} days' }, 'en')).toBe('1 day');
    expect(formatCount(3, { one: '{n} day', other: '{n} days' }, 'en')).toBe('3 days');
  });
});

describe('cutText', () => {
  it('keeps at most that many, never half an emoji at the end', () => {
    expect('عرض 😀'.slice(0, 5)).toBe('عرض \ud83d');
    expect(cutText('عرض 😀', 5)).toBe('عرض ');
    expect(cutText('عرض 😀', 6)).toBe('عرض 😀');
    expect(cutText('قصير', 10)).toBe('قصير');
    expect(cutText('x', 0)).toBe('');
  });
});

describe('truncateText', () => {
  it('never parts a letter from its tashkeel', () => {
    expect(truncateText('محمّد', 3, '')).toBe('محمّ');
    expect('محمّد'.slice(0, 3)).toBe('محم');
  });
  it('never splits an emoji', () => {
    expect(truncateText('أهلا 👨‍👩‍👧 بك', 6, '')).toBe('أهلا 👨‍👩‍👧');
    expect(truncateText('🇸🇦🇸🇦🇸🇦', 2, '')).toBe('🇸🇦🇸🇦');
  });
  it('adds the ellipsis only when it cuts, without a space before it', () => {
    expect(truncateText('مرحبا بك في التطبيق', 10)).toBe('مرحبا بك…');
    expect(truncateText('قصير', 10)).toBe('قصير');
  });
});
