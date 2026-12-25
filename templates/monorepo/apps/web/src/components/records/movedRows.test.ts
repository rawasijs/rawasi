import { describe, expect, it } from 'vitest';
import { movedRows } from './movedRows';

const row = (id: string, position: number) => ({ id, position });
const moved = (...rows: { id: string; position: number }[]) => movedRows(rows, (r) => r.position);

describe('movedRows', () => {
  it('saves nothing while every row is where it was', () => {
    expect(moved(row('a', 1), row('b', 2), row('c', 7))).toEqual([]);
  });

  it('gives the numbers already there in the new order, only to the rows that moved', () => {
    expect(moved(row('b', 2), row('a', 1), row('c', 7))).toEqual([row('b', 1), row('a', 2)]);
  });

  it('sets apart rows that shared one number', () => {
    expect(moved(row('b', 0), row('a', 0), row('c', 0))).toEqual([row('a', 1), row('c', 2)]);
  });
});
