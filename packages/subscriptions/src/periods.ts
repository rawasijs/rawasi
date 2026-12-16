import { addCivilMonths, isCivilDate } from '@rawasi/shared';
import type { Interval } from './plans';

const MONTHS: Readonly<Record<Interval, number>> = { month: 1, year: 12 };

/** Checks a civil date (`YYYY-MM-DD`) and gives it back. */
export function civilDate(value: string, name = 'date'): string {
  if (!isCivilDate(value)) throw new RangeError(`${name} must be a civil date (YYYY-MM-DD)`);
  return value;
}

/**
 * The date `periods` periods after `anchor`, on the anchor's day of the month, or on the month's
 * last day when it is shorter: from the 31st, 28 or 29 February, then 31 March.
 */
export function periodBoundary(anchor: string, interval: Interval, periods: number): string {
  return addCivilMonths(civilDate(anchor, 'anchor'), periods * MONTHS[interval]);
}

const monthIndex = (date: string): number =>
  Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;

/** The first period boundary after `date`: when the period running on `date` ends. */
export function nextBoundary(anchor: string, interval: Interval, date: string): string {
  civilDate(date);
  const step = MONTHS[interval];
  let periods = Math.max(1, Math.floor((monthIndex(date) - monthIndex(anchor)) / step));
  while (periods > 1 && periodBoundary(anchor, interval, periods - 1) > date) periods--;
  while (periodBoundary(anchor, interval, periods) <= date) periods++;
  return periodBoundary(anchor, interval, periods);
}
