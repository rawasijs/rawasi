import { describe, expect, it } from 'vitest';
import { slicesOf } from '../slices';

describe('slicesOf', () => {
  it('reads one page over several lists', () => {
    const take = (skip: number, limit: number) =>
      slicesOf([4, 3, 0, 10], skip, limit).map((s) => [s.skip, s.take]);
    expect(take(0, 5)).toEqual([
      [0, 4],
      [0, 1],
      [0, 0],
      [0, 0],
    ]);
    expect(take(5, 5)).toEqual([
      [4, 0],
      [1, 2],
      [0, 0],
      [0, 3],
    ]);
    expect(take(15, 5).map(([, n]) => n)).toEqual([0, 0, 0, 2]);
  });
});
