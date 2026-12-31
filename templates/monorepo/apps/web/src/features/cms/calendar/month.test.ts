import { describe, expect, it } from 'vitest';
import { monthGrid, shiftMonth } from './month';

describe('a month in weeks', () => {
  it('goes over the end of a year either way', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-12', -12)).toBe('2025-12');
  });

  it('shows whole weeks from Sunday, the months beside it at its ends', () => {
    const december = monthGrid('2026-12');
    expect(december[0]).toBe('2026-11-29');
    expect(december.at(-1)).toBe('2027-01-02');
    expect(december.length % 7).toBe(0);
    // February 2026 is exactly four weeks from a Sunday: nothing beside it.
    expect(monthGrid('2026-02')).toHaveLength(28);
  });
});
