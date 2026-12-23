import { describe, expect, it } from 'vitest';
import { SeededRandom } from '../random';

const many = <T>(count: number, make: () => T): T[] => Array.from({ length: count }, make);

describe('SeededRandom', () => {
  it('gives the same numbers for the same seed, others for another', () => {
    const of = (seed?: number | string) => {
      const random = new SeededRandom(seed);
      return many(5, () => random.int(0, 1_000_000));
    };
    expect(of(7)).toEqual(of(7));
    expect(of(7)).not.toEqual(of(8));
    expect(of()).toEqual(of(1));
    // Fixed for good: a demo database made last year is made the same today.
    expect(of(1)).toEqual([627074, 2735, 527447, 981051, 968378]);
  });

  it('takes a word as its seed, so a table filled from its name keeps its rows', () => {
    const of = (seed: number | string) => {
      const random = new SeededRandom(seed);
      return many(3, () => random.int(0, 1_000_000));
    };
    expect(of('customers')).toEqual(of('customers'));
    expect(of('customers')).not.toEqual(of('invoices'));
    expect(of('العملاء')).not.toEqual(of('الفواتير'));
    // FNV-1a's own test vector: 'a' is 0xe40c292c.
    expect(of('a')).toEqual(of(0xe40c292c));
  });

  it('stays within what it is asked, both ends included', () => {
    const random = new SeededRandom(3);
    const dice = many(600, () => random.int(1, 6));
    expect([...new Set(dice)].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(random.int(4, 4)).toBe(4);
    expect(random.digits(12)).toMatch(/^\d{12}$/);
    for (const n of many(200, () => random.next())) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });

  it('refuses what has no answer', () => {
    const random = new SeededRandom();
    expect(() => random.int(5, 4)).toThrow(RangeError);
    expect(() => random.int(0.5, 4)).toThrow(RangeError);
    expect(() => random.pick([])).toThrow(RangeError);
    expect(() => new SeededRandom(1.5)).toThrow(RangeError);
  });

  it('is true as often as it is told', () => {
    const random = new SeededRandom(9);
    expect(many(50, () => random.boolean(1)).every(Boolean)).toBe(true);
    expect(many(50, () => random.boolean(0)).some(Boolean)).toBe(false);
    const half = many(1000, () => random.boolean()).filter(Boolean).length;
    expect(half).toBeGreaterThan(400);
    expect(half).toBeLessThan(600);
  });

  it('samples without taking one twice, and leaves the list as it was', () => {
    const random = new SeededRandom(5);
    const list = ['أ', 'ب', 'ج', 'د'];
    const two = random.sample(list, 2);
    expect(new Set(two).size).toBe(2);
    expect(random.sample(list, 9).sort()).toEqual(['أ', 'ب', 'ج', 'د']);
    expect(list).toEqual(['أ', 'ب', 'ج', 'د']);
  });
});
