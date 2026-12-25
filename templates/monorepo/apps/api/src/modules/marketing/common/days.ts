import { addCivilDays, businessToday, civilDaysBetween } from '@rawasi/shared';

/** A civil day (`2026-12-25`, as it is in Riyadh) as the database keeps it, and back. */
export const dayAt = (day: string): Date => new Date(`${day}T00:00:00.000Z`);
export const dayIn = (date: Date): string => date.toISOString().slice(0, 10);

/** From one day to another, both in. */
export interface Period {
  from: string;
  to: string;
}

export const lengthOf = ({ from, to }: Period): number => civilDaysBetween(from, to) + 1;

/** Every day of it, the first first. */
export const daysOf = (period: Period): string[] =>
  Array.from({ length: lengthOf(period) }, (_, i) => addCivilDays(period.from, i));

/** The last `days` days, today among them. */
export function lastDays(days: number, now: Date): Period {
  const to = businessToday(now);
  return { from: addCivilDays(to, 1 - days), to };
}

/** As many days, right before it. */
export const before = (period: Period): Period => ({
  from: addCivilDays(period.from, -lengthOf(period)),
  to: addCivilDays(period.from, -1),
});
