import { BUSINESS_TIMEZONE, INTL_LOCALES, type Locale } from './locale';

/** What every screen prints for a value that is missing. */
export const EMPTY_VALUE = '—';

export type DateInput = Date | string | number | null | undefined;

export function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** An instant, read in the business time zone. */
export function formatDate(
  value: DateInput,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  const d = toDate(value);
  if (!d) return EMPTY_VALUE;
  return new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: BUSINESS_TIMEZONE,
    ...options,
  }).format(d);
}

export function formatDateTime(value: DateInput, locale: Locale): string {
  return formatDate(value, locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

export function formatTime(value: DateInput, locale: Locale): string {
  return formatDate(value, locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

/** A civil date `YYYY-MM-DD` (a birthday, a due date), formatted with no time-zone shift. */
export function formatCivilDate(
  value: string | null | undefined,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  if (!value) return EMPTY_VALUE;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return EMPTY_VALUE;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat(INTL_LOCALES[locale], { timeZone: 'UTC', ...options }).format(d);
}

export function formatNumber(
  value: number | string | null | undefined,
  locale: Locale,
  options: Intl.NumberFormatOptions = {},
): string {
  if (value === null || value === undefined || value === '') return EMPTY_VALUE;
  const n = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(n)) return EMPTY_VALUE;
  return new Intl.NumberFormat(INTL_LOCALES[locale], options).format(n);
}

/** Whole number with grouping (counts, kilometres). */
export function formatInteger(value: number | string | null | undefined, locale: Locale): string {
  return formatNumber(value, locale, { maximumFractionDigits: 0 });
}

/** A ratio (0.153) as a percentage (15.3%). */
export function formatPercent(
  value: number | null | undefined,
  locale: Locale,
  fractionDigits = 1,
): string {
  return formatNumber(value, locale, {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  });
}

/**
 * "12 minutes ago", "yesterday", "now": how long ago `value` was, relative to `now`.
 * A label only (last seen); never a decision.
 */
export function formatRelative(value: DateInput, now: Date, locale: Locale): string {
  const d = toDate(value);
  if (!d) return EMPTY_VALUE;
  const seconds = Math.round((d.getTime() - now.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(INTL_LOCALES[locale], { numeric: 'auto' });
  const abs = Math.abs(seconds);
  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.trunc(seconds / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.trunc(seconds / 3600), 'hour');
  return rtf.format(Math.trunc(seconds / 86_400), 'day');
}
