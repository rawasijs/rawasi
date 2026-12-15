import { describe, expect, it } from 'vitest';
import { normalizeArabic, stripDiacritics } from '../arabic';
import { normalizeDigits, toArabicIndicDigits } from '../digits';
import {
  formatSaudiMobile,
  mobileSearchDigits,
  normalizeSaudiMobile,
  whatsappNumber,
} from '../phone';

describe('digits', () => {
  it('turns Arabic-Indic and Persian digits into Latin', () => {
    expect(normalizeDigits('٠١٢٣ ۴۵۶')).toBe('0123 456');
  });
  it('writes a display number in Arabic-Indic digits with Arabic separators', () => {
    expect(toArabicIndicDigits('2,370.00 ر.س')).toBe('٢٬٣٧٠٫٠٠ ر.س');
  });
});

describe('normalizeArabic', () => {
  it('makes spelling variants meet', () => {
    expect(normalizeArabic('سيّارة الإسعاف')).toBe(normalizeArabic('سياره اسعاف'));
  });
  it('unifies alef, ya and hamza forms', () => {
    expect(normalizeArabic('أإآ مستشفى مؤسسة رئيس', { dropArticle: false })).toBe(
      'ااا مستشفي موسسه رييس',
    );
  });
  it('turns punctuation into spaces and lower-cases Latin', () => {
    expect(normalizeArabic('فلتر-زيت, Camry!')).toBe('فلتر زيت camry');
  });
  it('removes tashkeel and tatweel', () => {
    expect(stripDiacritics('فِلْتَـــر')).toBe('فلتر');
  });
});

describe('Saudi mobile numbers', () => {
  it.each([
    '0551234567',
    '551234567',
    '966551234567',
    '+966 55 123 4567',
    '00966551234567',
    '٠٥٥١٢٣٤٥٦٧',
    '+966 0551234567',
  ])('normalizes %s to E.164', (input) => {
    expect(normalizeSaudiMobile(input)).toBe('+966551234567');
  });
  it.each(['0112345678', '05512345', '+971551234567', 'abc', ''])('refuses %s', (input) => {
    expect(normalizeSaudiMobile(input)).toBeNull();
  });
  it('formats for local reading', () => {
    expect(formatSaudiMobile('+966551234567')).toBe('055 123 4567');
  });
  it('gives the wa.me number without the plus', () => {
    expect(whatsappNumber('0551234567')).toBe('966551234567');
  });
  it.each([
    ['0551', '551'],
    ['055 123', '55123'],
    ['+966 55 12', '5512'],
    ['00966551234567', '551234567'],
    ['٠٥٥١', '551'],
    ['4567', '4567'],
  ])('searches %s by the digits %s', (input, digits) => {
    expect(mobileSearchDigits(input)).toBe(digits);
  });
  it.each(['Sara', '055a', '05', '+966', '', null])('does not search %j as a number', (input) => {
    expect(mobileSearchDigits(input)).toBeNull();
  });
});
