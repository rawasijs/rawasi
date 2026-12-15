import { addCivilDays } from '@rawasi/shared';

/** The days of a month as weeks (Sunday first, as Saudi calendars print them), blanks around. */
export function monthGrid(month: string): (string | null)[][] {
  const first = `${month.slice(0, 7)}-01`;
  const weekday = new Date(`${first}T12:00:00Z`).getUTCDay();
  const days: (string | null)[] = Array.from({ length: weekday }, () => null);
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addCivilDays(d, 1)) days.push(d);
  while (days.length % 7) days.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}
