import { describe, expect, it } from 'vitest';
import { arrange } from './arrangement';

const ids = (list: { id: string }[]) => list.map((x) => x.id).join(' ');

describe('arrange', () => {
  it('starts in the app’s order, everything shown', () => {
    expect(arrange(['a', 'b'], [])).toEqual([
      { id: 'a', hidden: false },
      { id: 'b', hidden: false },
    ]);
  });

  it('keeps the person’s order and what they hid', () => {
    const saved = [
      { id: 'c', hidden: false },
      { id: 'a', hidden: true },
      { id: 'b', hidden: false },
    ];
    expect(arrange(['a', 'b', 'c'], saved)).toEqual(saved);
  });

  it('puts a new card in its own place, and drops one that is gone', () => {
    const saved = [
      { id: 'c', hidden: false },
      { id: 'old', hidden: false },
      { id: 'a', hidden: false },
    ];
    expect(ids(arrange(['a', 'new', 'c'], saved))).toBe('c a new');
    expect(ids(arrange(['first', 'a', 'c'], saved))).toBe('first c a');
  });
});
