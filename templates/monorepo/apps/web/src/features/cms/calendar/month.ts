import { addCivilDays } from '@rawasi/shared';

/** A month as `YYYY-MM`, some months before or after another. */
export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const at = y * 12 + (m - 1) + by;
  return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}`;
}

/** Which day of the week a civil date is, Sunday first: where the week starts here. */
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** The days a month's grid shows: whole weeks, with the ends of the months beside it. */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  const next = `${shiftMonth(month, 1)}-01`;
  const start = addCivilDays(first, -weekday(first));
  const days: string[] = [];
  for (let day = start; day < next || weekday(day) !== 0; day = addCivilDays(day, 1))
    days.push(day);
  return days;
}
