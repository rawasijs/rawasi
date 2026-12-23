import type { Locale } from './locale';
import { searchKey } from './arabic';
import { addCivilDays } from './civil-time';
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

/** 1 Muharram 1447, and the days of a month on average: near enough to look around it. */
const MUHARRAM_1447 = '2025-06-26';
const MEAN_MONTH = 29.530588;

/**
 * The civil (Gregorian) date `YYYY-MM-DD` of an Umm al-Qura date, `toHijri` the other way: the
 * expiry of an ID or a birth date given in Hijri. `null` for a day the month does not have (30 in a
 * month of 29) and outside 1300 to 1600, the years the calendar is set for.
 */
export function fromHijri({ year, month, day }: HijriDate): string | null {
  if (![year, month, day].every((n) => Number.isInteger(n))) return null;
  if (year < 1300 || year > 1600 || month < 1 || month > 12 || day < 1 || day > 30) return null;
  const days = ((year - 1447) * 12 + month - 1) * MEAN_MONTH + day - 1;
  const near = addCivilDays(MUHARRAM_1447, Math.round(days));
  for (const off of [0, 1, -1, 2, -2]) {
    const civil = addCivilDays(near, off);
    const found = toHijri(civil);
    if (found?.year === year && found.month === month && found.day === day) return civil;
  }
  return null;
}

/** The days of an Umm al-Qura month, 29 or 30; 0 when there is no such month. */
export function daysInHijriMonth(year: number, month: number): number {
  if (!fromHijri({ year, month, day: 1 })) return 0;
  return fromHijri({ year, month, day: 30 }) ? 30 : 29;
}

/** The months as people write them: `searchKey`'s letters, nothing between them. */
const MONTH_NAMES: readonly RegExp[] = [
  /^(?:ال)?محرم$|^(?:al)?muh?arr?am$/,
  /^صفر$|^safar$/,
  /^ربيع(?:ال)?اول$|^rab(?:i|ee)(?:i|(?:al|el|ul)?aw+al)$/,
  /^ربيع(?:ال)?(?:اخر|ثاني)$|^rab(?:i|ee)(?:ii|(?:al|el|ul)?(?:akh[ie]r|thani))$/,
  /^جمادي?(?:ال)?اولي?$|^jumada(?:i|(?:al|el|ul)?(?:ula|oola|aw+al))$/,
  /^جمادي?(?:ال)?(?:اخره?|ثانيه?)$|^jumada(?:ii|(?:al|el|ul)?(?:akh[ie]rah?|akh[ie]r|thani(?:yah?)?))$/,
  /^رجب$|^rajab$/,
  /^شعبان$|^sha+ban$/,
  /^رمضان$|^ramadh?an$/,
  /^شوال$|^shaw+al$/,
  /^(?:ذ[وي])?القعده$|^(?:dh|th|z)[ui](?:al|el|ul|l)?q[aei]{1,2}dah?$/,
  /^(?:ذ[وي])?الحجه$|^(?:dh|th|z)[ui](?:al|el|ul|l)?hij+ah?$/,
];

/**
 * A Hijri date as people write it: «15/9/1447»، «١٤٤٧-٠٩-١٥»، «15 رمضان 1447 هـ», "Ramadan 15, 1447
 * AH". `null` when it is not one, or no such day exists, or its year is not Hijri («15/9/2026»), so
 * a field can take either calendar: try this first, then `fromHijri` for the date to keep.
 */
export function parseHijri(text: string): HijriDate | null {
  const typed = searchKey(text).replace(/ ?(?:هجريه?|ه|ah|h)$/, '');
  const name = typed.replace(/[^a-z\u0621-\u064a]/g, '');
  const numbers = typed.match(/\d+/g) ?? [];
  const yearAt = numbers.findIndex((n) => n.length === 4);
  const [first = 0, second = 0] = numbers.filter((_, i) => i !== yearAt).map(Number);

  const date = { year: Number(numbers[yearAt]), month: second, day: first };
  if (name) date.month = MONTH_NAMES.findIndex((names) => names.test(name)) + 1;
  else if (yearAt === 0) [date.month, date.day] = [first, second];
  if (numbers.length !== (name ? 2 : 3) || (!name && yearAt === 1)) return null;
  return fromHijri(date) ? date : null;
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
