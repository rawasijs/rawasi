import { normalizeDigits } from './digits';

/** Tashkeel (harakat), Quranic marks and tatweel: decoration, never meaning, in search. */
const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
const PUNCTUATION = /[^\p{L}\p{N}\s]/gu;

/** Removes tashkeel and tatweel only: «فِلْتَـــر» → «فلتر». */
export function stripDiacritics(input: string): string {
  return input.replace(DIACRITICS, '');
}

export interface NormalizeArabicOptions {
  /** Drop «ال» at the start of each word (default true). */
  dropArticle?: boolean;
}

/**
 * Arabic text for matching and search, so «سيّارة الإسعاف» and «سياره اسعاف» meet. The same
 * function must run on what is stored and on what is searched.
 *
 *   1. Arabic-Indic digits → Latin
 *   2. tashkeel and tatweel removed
 *   3. أ إ آ ٱ → ا · ة → ه · ى → ي · ؤ → و · ئ → ي
 *   4. punctuation → space, whitespace collapsed, Latin letters lower-cased
 *   5. «ال» dropped at the start of each word longer than three letters
 */
export function normalizeArabic(input: string, options: NormalizeArabicOptions = {}): string {
  const { dropArticle = true } = options;
  const text = stripDiacritics(normalizeDigits(input))
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(PUNCTUATION, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  if (!dropArticle) return text;
  return text
    .split(' ')
    .map((w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w))
    .join(' ');
}
