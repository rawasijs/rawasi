import { describe, expect, it } from 'vitest';
import { sameData } from './same';

describe('whether two pieces of data are the same', () => {
  it('does not mind the order of the keys, at any depth', () => {
    const typed = [{ label: 'الرئيسية', href: '/', children: [{ label: 'خدماتنا', href: '/s' }] }];
    const kept = [{ href: '/', label: 'الرئيسية', children: [{ href: '/s', label: 'خدماتنا' }] }];
    expect(sameData(typed, kept)).toBe(true);
    expect(sameData({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  });

  it('minds what they say, and the order of a list', () => {
    expect(sameData({ a: 1 }, { a: 2 })).toBe(false);
    expect(sameData({ a: null }, { a: '' })).toBe(false);
    expect(sameData(['أ', 'ب'], ['ب', 'أ'])).toBe(false);
  });
});
