/*
 * Mixed-direction text. In an Arabic sentence, a value with Latin letters or a sign
 * («INV-2026-000001», «+966 55 123 4567», «-250») is laid out by its neighbours and comes out
 * scrambled («4567 123 55 966+»); an Arabic name in an English sentence pulls the words around it.
 * Unicode's isolates (FSI … PDI) keep such a value in its own direction and leave the sentence's
 * alone.
 */

export type TextDirection = 'rtl' | 'ltr';

const RIGHT_TO_LEFT =
  '\\p{Script=Arabic}\\p{Script=Hebrew}\\p{Script=Syriac}\\p{Script=Thaana}\\p{Script=Nko}';
const RTL_LETTER = new RegExp(`(?=\\p{L})[${RIGHT_TO_LEFT}]`, 'u');
const LTR_LETTER = new RegExp(`(?=\\p{L})[^${RIGHT_TO_LEFT}]`, 'u');
const STRONG = /\p{L}/gu;
/** First Strong Isolate and Pop Directional Isolate. */
export const FSI = '\u2068';
export const PDI = '\u2069';

/** The direction of a text's first letter, or null when it has none (digits, punctuation). */
export function textDirection(text: string): TextDirection | null {
  for (const [letter] of text.matchAll(STRONG)) return RTL_LETTER.test(letter) ? 'rtl' : 'ltr';
  return null;
}

/** A link or an email address: one run with no spaces, which apps make clickable. */
const LINK = /^(?:[a-z][a-z0-9+.-]*:\/\/\S+|[^\s@]+@[^\s@]+\.[^\s@]+)$/i;

/**
 * Whether a value put into a sentence of `direction` would be laid out wrongly: in Arabic, one
 * with a Latin letter or a leading sign; in English, one with an Arabic letter. Plain numbers,
 * dates and Arabic words in Arabic need nothing. A link or an email address is never isolated:
 * a mark beside it could be taken into the link by the app that makes it clickable.
 */
export function needsIsolation(value: string, direction: TextDirection): boolean {
  if (LINK.test(value.trim())) return false;
  return direction === 'rtl'
    ? LTR_LETTER.test(value) || /^\s*[+\-−]/.test(value)
    : RTL_LETTER.test(value);
}

/**
 * The value wrapped in FSI … PDI when it needs it (`needsIsolation`), for plain text: SMS, push,
 * in-app notifications, an email's text part. In HTML use `<bdi>`.
 */
export function isolate(value: string, direction: TextDirection): string {
  return needsIsolation(value, direction) ? `${FSI}${value}${PDI}` : value;
}
