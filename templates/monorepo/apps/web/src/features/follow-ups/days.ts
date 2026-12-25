import { addCivilDays, civilWeekday } from '@rawasi/shared';

/**
 * The days people most go back to someone on, a press each. A day is offered once: on a Saturday
 * tomorrow is the Sunday that comes, and on a Sunday a week later is.
 */
export function quickDays(today: string) {
  const days = [
    { key: 'today', day: today },
    { key: 'tomorrow', day: addCivilDays(today, 1) },
    { key: 'sunday', day: addCivilDays(today, 7 - civilWeekday(today)) },
    { key: 'week', day: addCivilDays(today, 7) },
  ] as const;
  return days.filter((d, i) => days.findIndex((o) => o.day === d.day) === i);
}
