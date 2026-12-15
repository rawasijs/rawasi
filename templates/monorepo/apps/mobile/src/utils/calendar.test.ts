import { describe, expect, it } from '@jest/globals';
import { monthGrid } from './calendar';

describe('monthGrid', () => {
  it('lays a month out in weeks from Sunday, with blanks around it', () => {
    // 1 December 2026 is a Tuesday; the 31st a Thursday.
    const weeks = monthGrid('2026-12-15');
    expect(weeks[0]).toEqual([
      null,
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ]);
    expect(weeks.at(-1)).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
    ]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
});
