import { nameInitials } from '@rawasi/arabic';
import {
  businessToday,
  civilDaysBetween,
  formatCivilDate,
  formatDate,
  formatInteger,
  formatMoney,
  formatRelative,
  formatSaudiMobile,
  toHalalas,
} from '@rawasi/shared';
import { LOCALE } from './locale';

/** Halalas as the screens show them: 3,500 or 3,500.50, no currency (the label says ر.س). */
export const money = (halalas: number | null | undefined) =>
  formatMoney(halalas, LOCALE, { showCurrency: false, trimWhole: true });

/** What a person typed (Arabic digits, commas and spaces allowed) in halalas, or null. */
export const parseSar = (text: string) => {
  const value = toHalalas(text);
  return value === null || value < 0 ? null : value;
};

/** Halalas as a form shows them for editing: 3500 or 3500.5, no separators. */
export const sarInput = (halalas: number | null | undefined) =>
  halalas === null || halalas === undefined ? '' : String(halalas / 100);

/** A count as people read it: 1,048,575. */
export const whole = (n: number) => formatInteger(n, LOCALE);

/** A civil date (YYYY-MM-DD): 1 ديسمبر 2026, or 1 ديسمبر without the year. */
export const civilDate = (date: string | null | undefined, withYear = true) =>
  formatCivilDate(date, LOCALE, withYear ? undefined : { day: 'numeric', month: 'long' });

/** A day near this one, as people say it: «أمس», «اليوم», «غدًا», or «الأحد، 27 ديسمبر». */
export const nearDay = (date: string, now = new Date()) => {
  const days = civilDaysBetween(businessToday(now), date);
  if (Math.abs(days) < 2)
    return new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' }).format(days, 'day');
  return formatCivilDate(date, LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
};

/** An instant (ISO), read in Riyadh: 1 ديسمبر 2026, or 1 ديسمبر without the year. */
export const instantDate = (iso: string | null | undefined, withYear = true) =>
  formatDate(iso, LOCALE, withYear ? undefined : { day: 'numeric', month: 'long' });

/** How long ago an instant was: «قبل 5 دقائق», «أمس». */
export const ago = (iso: string | null | undefined, now = new Date()) =>
  iso ? formatRelative(iso, now, LOCALE) : '—';

/** 055 123 4567: how a Saudi reads a mobile. */
export const mobile = (e164: string | null | undefined) => (e164 ? formatSaudiMobile(e164) : '—');

/** The business day in Riyadh (YYYY-MM-DD). */
export const today = (now = new Date()) => businessToday(now);

/** The letters for a person's picture, of the first name and the last: «عبد الله محمد» → «ع م». */
export const initialsOf = nameInitials;

/** A size as people read it: 820 B, 14 KB, 2.4 MB, 38 GB. */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  const [size, unit] = bytes < 1024 ** 3 ? [bytes / 1024 ** 2, 'MB'] : [bytes / 1024 ** 3, 'GB'];
  return `${size.toFixed(1).replace(/\.0$/, '')} ${unit}`;
}

/** Between names one after another: «سارة، خالد», “Sara, Khaled” (`names.join(COMMA)`). */
export const COMMA = LOCALE === 'ar' ? '، ' : ', ';

/** Between steps, the way the language is read. */
export const THEN = LOCALE === 'ar' ? ' ← ' : ' → ';

/** Somebody's own words inside a sentence: «كذا», “so”. */
export const quoted = (text: string) => (LOCALE === 'ar' ? `«${text}»` : `“${text}”`);
