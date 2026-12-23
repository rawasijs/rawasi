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

  it('picks the heavier more often, and never what weighs nothing', () => {
    const random = new SeededRandom(6);
    const states = many(900, () =>
      random.weighted([
        ['paid', 6],
        ['draft', 3],
        ['lost', 0],
      ]),
    );
    const paid = states.filter((state) => state === 'paid').length;
    expect(paid).toBeGreaterThan(550);
    expect(paid).toBeLessThan(650);
    expect(new Set(states)).toEqual(new Set(['paid', 'draft']));
    expect(random.weighted([['only', 0.1]])).toBe('only');
    expect(() => random.weighted([['none', 0]])).toThrow(RangeError);
    expect(() => random.weighted([])).toThrow(RangeError);
  });

  it('gives a fraction of the digits asked for, within what it is asked', () => {
    const random = new SeededRandom(7);
    const ratings = many(300, () => random.decimal(3, 5, 1));
    for (const rating of ratings) {
      expect(rating).toBeGreaterThanOrEqual(3);
      expect(rating).toBeLessThanOrEqual(5);
      expect(String(rating)).toMatch(/^\d(\.\d)?$/);
    }
    expect(new Set(ratings).size).toBe(21);
    expect(String(random.decimal(0.01, 0.99))).toMatch(/^0\.\d{1,2}$/);
  });

  it('shuffles all of a list, and leaves the list as it was', () => {
    const random = new SeededRandom(8);
    const list = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = random.shuffle(list);
    expect(shuffled).not.toEqual(list);
    expect([...shuffled].sort()).toEqual(list);
    expect(list).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('keeps the type of what it picks, so a status goes where one is wanted', () => {
    type Status = 'draft' | 'paid' | 'canceled';
    const random = new SeededRandom(9);
    const of: Status[] = [
      random.pick(['draft', 'paid']),
      random.weighted([
        ['paid', 2],
        ['canceled', 1],
      ]),
      ...random.sample(['draft', 'paid'], 1),
      ...random.shuffle(['draft', 'paid']),
    ];
    expect(of).toHaveLength(5);
    // @ts-expect-error it may be one that is no status
    const wrong: Status = random.pick(['draft', 'gone']);
    expect(wrong).toBeDefined();
  });
});
