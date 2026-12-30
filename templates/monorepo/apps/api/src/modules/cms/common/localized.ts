import { pickLocalized, type Locale, type Localized } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';

/** A text kept in both languages (`{ ar, en }`), or null for anything else. */
export const localized = (value: Prisma.JsonValue | null | undefined): Localized | null =>
  value && typeof value === 'object' && !Array.isArray(value) && typeof value.ar === 'string'
    ? { ar: value.ar, en: typeof value.en === 'string' ? value.en : null }
    : null;

/** The same as a person gave it, for the database: no empty English (it falls back to Arabic). */
export const bothTexts = (value: { ar: string; en?: string | null }) => ({
  ar: value.ar,
  ...(value.en ? { en: value.en } : {}),
});

/** A text in one language: the Arabic one where there is no English. */
export const textIn = (value: { ar: string; en?: string | null }, locale: Locale) =>
  pickLocalized({ ar: value.ar, en: value.en ?? null }, locale);
