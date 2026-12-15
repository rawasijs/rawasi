import { describe, expect, it } from 'vitest';

/** Intl puts a no-break space between currency and amount. */
const plain = (s: string) => s.replace(/\s/gu, ' ');
import {
  allocate,
  formatMoney,
  percentOf,
  sumHalalas,
  toDecimalString,
  toHalalas,
  vatOf,
  withVat,
} from '../money';

describe('toHalalas', () => {
  it('parses decimals as text so 1.005-style float errors never happen', () => {
    expect(toHalalas('1.01')).toBe(101);
    expect(toHalalas(149.5)).toBe(14950);
    expect(toHalalas('0.29')).toBe(29);
  });
  it('accepts grouping, Arabic-Indic digits and the Arabic decimal sign', () => {
    expect(toHalalas('2,370.00')).toBe(237000);
    expect(toHalalas('٢٬٣٧٠٫٥')).toBe(237050);
  });
  it('keeps the sign', () => {
    expect(toHalalas('-12.30')).toBe(-1230);
  });
  it('refuses text that is not an amount or has more than two decimals', () => {
    expect(toHalalas('abc')).toBeNull();
    expect(toHalalas('1.234')).toBeNull();
    expect(toHalalas('')).toBeNull();
  });
});

describe('toDecimalString', () => {
  it('writes two decimals for a database or partner API', () => {
    expect(toDecimalString(14950)).toBe('149.50');
    expect(toDecimalString(5)).toBe('0.05');
    expect(toDecimalString(-1230)).toBe('-12.30');
  });
  it('refuses a float', () => {
    expect(() => toDecimalString(1.5)).toThrow(TypeError);
  });
});

describe('VAT', () => {
  it('finds the 15% VAT inside an inclusive total', () => {
    expect(vatOf(11500)).toBe(1500);
  });
  it('makes a net price inclusive', () => {
    expect(withVat(10000)).toBe(11500);
  });
});

describe('percentOf', () => {
  it('rounds half away from zero', () => {
    expect(percentOf(105, 5000)).toBe(53);
    expect(percentOf(-105, 5000)).toBe(-53);
  });
});

describe('allocate', () => {
  it('splits so the parts always add up to the amount', () => {
    const parts = allocate(10000, [1, 1, 1]);
    expect(parts).toEqual([3334, 3333, 3333]);
    expect(sumHalalas(parts)).toBe(10000);
  });
  it('follows the weights', () => {
    expect(allocate(1000, [3, 1])).toEqual([750, 250]);
  });
  it('refuses weights with no positive total', () => {
    expect(() => allocate(100, [0, 0])).toThrow(RangeError);
  });
});

describe('formatMoney', () => {
  it('formats halalas in English with the currency', () => {
    expect(plain(formatMoney(14950, 'en'))).toBe('SAR 149.50');
  });
  it('uses Latin digits in Arabic', () => {
    expect(formatMoney(14950, 'ar', { showCurrency: false })).toBe('149.50');
  });
  it('can drop .00 from whole amounts', () => {
    expect(plain(formatMoney(14900, 'en', { trimWhole: true }))).toBe('SAR 149');
  });
  it('prints the empty value for a missing amount', () => {
    expect(formatMoney(null, 'ar')).toBe('—');
  });
});
