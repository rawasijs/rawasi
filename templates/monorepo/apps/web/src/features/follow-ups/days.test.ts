import { describe, expect, it } from 'vitest';
import { quickDays } from './days';

describe('quickDays', () => {
  const on = (today: string) => quickDays(today).map(({ key, day }) => `${key} ${day}`);

  it('offers today, tomorrow, the Sunday that starts the week, and a week later', () => {
    // A Thursday: tomorrow is the weekend, and Sunday is the next working day.
    expect(on('2026-12-24')).toEqual([
      'today 2026-12-24',
      'tomorrow 2026-12-25',
      'sunday 2026-12-27',
      'week 2026-12-31',
    ]);
  });

  it('offers no day twice', () => {
    expect(on('2026-12-26')).toEqual([
      'today 2026-12-26',
      'tomorrow 2026-12-27',
      'week 2027-01-02',
    ]);
    expect(on('2026-12-27')).toEqual([
      'today 2026-12-27',
      'tomorrow 2026-12-28',
      'sunday 2027-01-03',
    ]);
  });
});
