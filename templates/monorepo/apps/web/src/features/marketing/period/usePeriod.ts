import { addCivilDays, civilDaysBetween } from '@rawasi/shared';
import { useSearchParams } from 'react-router';
import { isCivilDate, today } from '@starter/shared';

/** The ready ones, in days, each with its word in `cms.visits.days`. */
export const PERIODS = [7, 30, 90] as const;
export type Days = (typeof PERIODS)[number];
export const PERIOD_WORDS = { 7: 'week', 30: 'month', 90: 'quarter' } as const;
/** What a report covers until another is chosen. */
export const USUAL: Days = 30;
/** The API works out a year at most. */
const LONGEST = 366;

export interface Period {
  from: string;
  to: string;
  /** One of the ready ones, ending today; null for one of the person's own. */
  days: Days | null;
  pick: (days: Days) => void;
  setRange: (range: { from?: string; to?: string }) => void;
}

/** The days a report covers, kept in the address: a link or a reload shows the same ones. */
export function usePeriod(): Period {
  const [params, setParams] = useSearchParams();
  const now = today();
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const own =
    isCivilDate(from) && isCivilDate(to) && from <= to && civilDaysBetween(from, to) < LONGEST;
  const days = PERIODS.find((d) => String(d) === params.get('days')) ?? USUAL;
  const change = (values: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const key of ['days', 'from', 'to', 'page']) next.delete(key);
    for (const [key, value] of Object.entries(values)) next.set(key, value);
    setParams(next, { replace: true });
  };
  const shown = own
    ? { from, to, days: null }
    : { from: addCivilDays(now, 1 - days), to: now, days };
  return {
    ...shown,
    pick: (d) => change(d === USUAL ? {} : { days: String(d) }),
    // Moving one end past the other, or too far from it, brings the other along.
    setRange: (range) => {
      let next = { from: shown.from, to: shown.to, ...range };
      if (!isCivilDate(next.from) || !isCivilDate(next.to)) return;
      if (next.from > next.to)
        next = range.from ? { ...next, to: next.from } : { ...next, from: next.to };
      if (civilDaysBetween(next.from, next.to) >= LONGEST)
        next = range.from
          ? { ...next, to: addCivilDays(next.from, LONGEST - 1) }
          : { ...next, from: addCivilDays(next.to, 1 - LONGEST) };
      change(next);
    },
  };
}
