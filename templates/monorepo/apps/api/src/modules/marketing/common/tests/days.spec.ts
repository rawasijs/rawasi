import { describe, expect, it } from 'vitest';
import { before, dayAt, dayIn, daysOf, lastDays, lengthOf } from '../days';

describe('the days of a period', () => {
  const january = { from: '2027-01-01', to: '2027-01-31' };

  it('counts both its ends', () => {
    expect(lengthOf(january)).toBe(31);
    expect(daysOf({ from: '2027-02-27', to: '2027-03-01' })).toEqual([
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
    ]);
  });

  it('is compared with as many days right before it', () => {
    expect(before(january)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(before({ from: '2027-01-05', to: '2027-01-05' })).toEqual({
      from: '2027-01-04',
      to: '2027-01-04',
    });
  });

  it('ends today, as it is in Riyadh', () => {
    // Two in the morning there, still the day before in UTC.
    expect(lastDays(7, new Date('2026-12-24T23:00:00Z'))).toEqual({
      from: '2026-12-19',
      to: '2026-12-25',
    });
  });

  it('comes back from the database as it went', () => {
    expect(dayIn(dayAt('2026-12-25'))).toBe('2026-12-25');
  });
});
