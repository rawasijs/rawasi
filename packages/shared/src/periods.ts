import { addCivilDays, addMonths, businessToday, civilDaysBetween } from './civil-time';

/** A range of civil dates in the business time zone: `from` inclusive, `to` exclusive. */
export interface CivilRange {
  from: string;
  to: string;
}

export const PERIOD_PRESETS = [
  'today',
  'yesterday',
  'last7',
  'last30',
  'thisMonth',
  'lastMonth',
  'thisQuarter',
  'thisYear',
  'lastYear',
] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

/** A dashboard preset resolved against `now`, in Asia/Riyadh. */
export function resolvePeriod(preset: PeriodPreset, now: Date): CivilRange {
  const today = businessToday(now);
  const month = today.slice(0, 7);
  const year = Number(today.slice(0, 4));
  switch (preset) {
    case 'today':
      return { from: today, to: addCivilDays(today, 1) };
    case 'yesterday':
      return { from: addCivilDays(today, -1), to: today };
    case 'last7':
      return { from: addCivilDays(today, -6), to: addCivilDays(today, 1) };
    case 'last30':
      return { from: addCivilDays(today, -29), to: addCivilDays(today, 1) };
    case 'thisMonth':
      return { from: `${month}-01`, to: `${addMonths(month, 1)}-01` };
    case 'lastMonth':
      return { from: `${addMonths(month, -1)}-01`, to: `${month}-01` };
    case 'thisQuarter': {
      const q = Math.floor((Number(today.slice(5, 7)) - 1) / 3) * 3 + 1;
      const start = `${year}-${String(q).padStart(2, '0')}`;
      return { from: `${start}-01`, to: `${addMonths(start, 3)}-01` };
    }
    case 'thisYear':
      return { from: `${year}-01-01`, to: `${year + 1}-01-01` };
    case 'lastYear':
      return { from: `${year - 1}-01-01`, to: `${year}-01-01` };
  }
}

/** The range just before, of the same length (for "vs previous period"). Whole months compare to whole months. */
export function previousPeriod(range: CivilRange): CivilRange {
  const wholeMonths = range.from.endsWith('-01') && range.to.endsWith('-01');
  if (wholeMonths) {
    const months =
      (Number(range.to.slice(0, 4)) - Number(range.from.slice(0, 4))) * 12 +
      Number(range.to.slice(5, 7)) -
      Number(range.from.slice(5, 7));
    return { from: `${addMonths(range.from.slice(0, 7), -months)}-01`, to: range.from };
  }
  const days = civilDaysBetween(range.from, range.to);
  return { from: addCivilDays(range.from, -days), to: range.from };
}

/** Change from previous to current as a ratio (0.25 = +25%); null when there is nothing to compare to. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / Math.abs(previous);
}
