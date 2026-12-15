export const SUPPORTED_LOCALES = ['ar', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'ar';

/** Every project's business clock. Dates a person reads are in this zone, never the server's. */
export const BUSINESS_TIMEZONE = 'Asia/Riyadh';

/**
 * The one place the calendar and digits decision lives: Gregorian calendar and Latin digits in
 * Arabic too. A screen that wants Arabic-Indic digits runs the result through
 * `toArabicIndicDigits`.
 */
export const INTL_LOCALES: Readonly<Record<Locale, string>> = {
  ar: 'ar-u-ca-gregory-nu-latn',
  en: 'en-GB',
};

const DIRECTIONS: Readonly<Record<Locale, 'rtl' | 'ltr'>> = { ar: 'rtl', en: 'ltr' };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function localeDirection(locale: Locale): 'rtl' | 'ltr' {
  return DIRECTIONS[locale];
}

/** A text kept in both languages. Arabic is required; English falls back to it. */
export interface Localized {
  ar: string;
  en?: string | null;
}

export function pickLocalized(value: Localized | null | undefined, locale: Locale): string {
  if (!value) return '';
  if (locale === 'en' && value.en) return value.en;
  return value.ar;
}
