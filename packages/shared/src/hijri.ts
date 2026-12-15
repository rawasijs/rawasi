import type { Locale } from './locale';
import { EMPTY_VALUE } from './format';

/** Umm al-Qura, the calendar Saudi government documents use. Latin digits, as everywhere else. */
const HIJRI_LOCALES: Readonly<Record<Locale, string>> = {
  ar: 'ar-SA-u-ca-islamic-umalqura-nu-latn',
  en: 'en-u-ca-islamic-umalqura',
};

const partsFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

export interface HijriDate {
  year: number;
  /** 1 = Muharram … 9 = Ramadan … 12 = Dhu al-Hijjah */
  month: number;
  day: number;
}

function civilNoonUtc(civil: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(civil)) return null;
  const d = new Date(`${civil}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** The Umm al-Qura date of a civil (Gregorian) date `YYYY-MM-DD`. */
export function toHijri(civil: string): HijriDate | null {
  const d = civilNoonUtc(civil);
  if (!d) return null;
  const parts = Object.fromEntries(
    partsFormatter.formatToParts(d).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  return {
    year: Number.parseInt(parts.year ?? '', 10),
    month: Number(parts.month),
    day: Number(parts.day),
  };
}

/** A civil date written in the Hijri calendar: «١٥ رمضان ١٤٤٧ هـ» style, with Latin digits. */
export function formatHijri(
  civil: string | null | undefined,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  const d = civil ? civilNoonUtc(civil) : null;
  if (!d) return EMPTY_VALUE;
  return new Intl.DateTimeFormat(HIJRI_LOCALES[locale], { timeZone: 'UTC', ...options }).format(d);
}
