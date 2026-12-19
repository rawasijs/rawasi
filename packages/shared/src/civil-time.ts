import { BUSINESS_TIMEZONE } from './locale';

/**
 * Civil date and time ↔ instant in the business time zone (Asia/Riyadh). Instants are stored as
 * ISO UTC; people pick and read dates in the business calendar. Display goes through `format`.
 */
const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export interface CivilDateTime {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  time: string;
}

export function toBusinessParts(instant: Date | string): CivilDateTime {
  const parts = Object.fromEntries(
    partsFormatter.formatToParts(new Date(instant)).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** Today's civil date (YYYY-MM-DD) in the business time zone. Pass `now` so tests never depend on the clock. */
export function businessToday(now: Date): string {
  return toBusinessParts(now).date;
}

function parseCivil(date: string, time = '00:00'): number {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0);
}

/** The instant (ISO, UTC) of a civil date and time in the business time zone. */
export function businessInstant(date: string, time = '00:00'): string {
  const wanted = parseCivil(date, time);
  let guess = wanted;
  // Two passes settle any offset, daylight saving included.
  for (let i = 0; i < 2; i++) {
    const seen = toBusinessParts(new Date(guess));
    guess += wanted - parseCivil(seen.date, seen.time);
  }
  return new Date(guess).toISOString();
}

export function isCivilDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

/** YYYY-MM-DD plus n days. */
export function addCivilDays(date: string, days: number): string {
  return new Date(parseCivil(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD); negative when `to` is earlier. */
export function civilDaysBetween(from: string, to: string): number {
  return Math.round((parseCivil(to) - parseCivil(from)) / 86_400_000);
}

/** Day of the week of a civil date, 0 = Sunday. */
export function civilWeekday(date: string): number {
  return new Date(parseCivil(date)).getUTCDay();
}

/** Days in the month of a civil `YYYY-MM`. */
export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, m ?? 1, 0)).getUTCDate();
}

/**
 * A civil date plus n months (n may be negative), keeping its day, or the month's last day when
 * the month is shorter: 31 January + 1 month = 28 (or 29) February. For instalments, renewals
 * and payroll periods.
 */
export function addCivilMonths(date: string, n: number): string {
  const value: unknown = date;
  if (!isCivilDate(value)) throw new RangeError(`Not a civil date: ${String(value)}`);
  if (!Number.isInteger(n)) throw new RangeError('Months must be a whole number');
  const month = addMonths(date.slice(0, 7), n);
  const day = Math.min(Number(date.slice(8, 10)), daysInMonth(month));
  return `${month}-${String(day).padStart(2, '0')}`;
}

/** `YYYY-MM` plus n months. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1 + n, 1)).toISOString().slice(0, 7);
}
