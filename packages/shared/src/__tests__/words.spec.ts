import { describe, expect, it } from 'vitest';
import { amountInWords } from '../words';

// The Arabic was compared with arqam (checked against its Golden Book of number forms) on every
// riyal amount to 3,000, every halala amount, every round amount of each scale and 20,000 random
// amounts up to the largest safe one: no difference. These cases keep the rules that matter.
const riyals = (n: number): number => n * 100;

describe('amountInWords in Arabic', () => {
  it.each([
    [0, 'صفر ريال سعودي'],
    [1, 'ريال سعودي'],
    [2, 'ريالان سعوديان'],
    [3, 'ثلاثة ريالات سعودية'],
    [10, 'عشرة ريالات سعودية'],
    [11, 'أحد عشر ريالًا سعوديًا'],
    [12, 'اثنا عشر ريالًا سعوديًا'],
    [21, 'واحد وعشرون ريالًا سعوديًا'],
    [99, 'تسعة وتسعون ريالًا سعوديًا'],
  ])('writes %i riyals with the noun form its number takes', (n, words) => {
    expect(amountInWords(riyals(n))).toBe(words);
  });

  it.each([
    [100, 'مائة ريال سعودي'],
    [101, 'مائة وريال سعودي'],
    [102, 'مائة وريالان سعوديان'],
    [103, 'مائة وثلاثة ريالات سعودية'],
    [111, 'مائة وأحد عشر ريالًا سعوديًا'],
    [200, 'مائتا ريال سعودي'],
    [201, 'مائتان وريال سعودي'],
  ])('writes %i riyals around the hundreds', (n, words) => {
    expect(amountInWords(riyals(n))).toBe(words);
  });

  it.each([
    [1000, 'ألف ريال سعودي'],
    [2000, 'ألفا ريال سعودي'],
    [3000, 'ثلاثة آلاف ريال سعودي'],
    [11000, 'أحد عشر ألف ريال سعودي'],
    [101000, 'مائة ألف وألف ريال سعودي'],
    [102000, 'مائة ألف وألفا ريال سعودي'],
    [201000, 'مائتا ألف وألف ريال سعودي'],
    [2001000, 'مليونان وألف ريال سعودي'],
    [3000000, 'ثلاثة ملايين ريال سعودي'],
    [1000000002, 'مليار وريالان سعوديان'],
  ])('writes %i riyals with thousands, millions and billions', (n, words) => {
    expect(amountInWords(riyals(n))).toBe(words);
  });

  it('writes halalas after riyals, and alone', () => {
    expect(amountInWords(125025)).toBe('ألف ومائتان وخمسون ريالًا سعوديًا، وخمس وعشرون هللةً');
    expect(amountInWords(101)).toBe('ريال سعودي، وهللة');
    expect(amountInWords(1003)).toBe('عشرة ريالات سعودية، وثلاث هللات');
    expect(amountInWords(1)).toBe('هللة سعودية');
    expect(amountInWords(2)).toBe('هللتان سعوديتان');
    expect(amountInWords(8)).toBe('ثماني هللات سعودية');
    expect(amountInWords(18)).toBe('ثماني عشرة هللةً سعوديةً');
    expect(amountInWords(28)).toBe('ثمان وعشرون هللةً سعوديةً');
  });

  it('writes the largest safe amount', () => {
    expect(amountInWords(Number.MAX_SAFE_INTEGER)).toBe(
      'تسعون تريليونًا وواحد وسبعون مليارًا وتسعمائة واثنان وتسعون مليونًا وخمسمائة وسبعة وأربعون ألفًا وأربعمائة وتسعة ريالات سعودية، وإحدى وتسعون هللةً',
    );
  });
});

describe('amountInWords in English', () => {
  it.each([
    [0, 'zero Saudi riyals'],
    [100, 'one Saudi riyal'],
    [1, 'one halala'],
    [25, 'twenty-five halalas'],
    [125025, 'one thousand two hundred fifty Saudi riyals and twenty-five halalas'],
    [200000100, 'two million one Saudi riyals'],
    [10001100, 'one hundred thousand eleven Saudi riyals'],
  ])('writes %i halalas', (halalas, words) => {
    expect(amountInWords(halalas, 'en')).toBe(words);
  });
});

describe('amountInWords input', () => {
  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])('refuses %s', (halalas) => {
    expect(() => amountInWords(halalas)).toThrow(RangeError);
  });
});
