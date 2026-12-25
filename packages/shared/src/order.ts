import type { Locale } from './locale';

/*
 * Arabic order, counts and lengths, the same in Node, the browser and the phone (Hermes has no
 * complete Intl.PluralRules or Intl.Segmenter, so none is relied on here).
 */

const AR = new Intl.Collator('ar-u-kn', { numeric: true });

/**
 * Sorts as people read: «إبراهيم» beside «ابراهيم» and «أحمد» beside «احمد», «9» before «10»,
 * Arabic before Latin, Latin by letter whatever its case. A plain `.sort()` orders by code point:
 * «10» before «9», «Zaid» before «adam», the alef forms apart.
 */
export function compareArabic(a: string, b: string): number {
  return AR.compare(a, b);
}

/**
 * `rawasi_ar`: Postgres's collation for the same order (ICU's Arabic, numbers by value), for a
 * column lists sort by: `name TEXT COLLATE rawasi_ar`. Comparing stays exact («أحمد» ≠ «احمد»),
 * so unique indexes keep their meaning.
 */
export const ARABIC_COLLATION_SQL = `CREATE COLLATION IF NOT EXISTS rawasi_ar (provider = icu, locale = 'ar-u-kn');`;

export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/**
 * The Arabic plural category of a whole number: 0 zero, 1 one, 2 two, 3–10 few (and 103–110…),
 * 11–99 many (and 111–199…), otherwise other (100, 101, 102…).
 */
export function arabicPlural(n: number): PluralCategory {
  const i = Math.abs(Math.trunc(n));
  if (i === 0) return 'zero';
  if (i === 1) return 'one';
  if (i === 2) return 'two';
  const r = i % 100;
  if (r >= 3 && r <= 10) return 'few';
  if (r >= 11 && r <= 99) return 'many';
  return 'other';
}

/** A noun's forms with a count; `{n}` is the number. Missing forms fall back to `other`. */
export type CountForms = Partial<Record<PluralCategory, string>> & { other: string };

/**
 * A number with its noun as Arabic says it, for server-side text (emails, SMS) where i18next is
 * not at hand: `formatCount(3, DAYS)` → «3 أيام», 11 → «11 يومًا», 1 → «يوم واحد», 2 → «يومان».
 *
 *   const DAYS = { one: 'يوم واحد', two: 'يومان', few: '{n} أيام', many: '{n} يومًا', other: '{n} يوم' };
 *
 * English passes `{ one: '{n} day', other: '{n} days' }` with `locale: 'en'`.
 */
export function formatCount(n: number, forms: CountForms, locale: Locale = 'ar'): string {
  const category: PluralCategory =
    locale === 'ar' ? arabicPlural(n) : Math.abs(n) === 1 ? 'one' : 'other';
  const form = forms[category] ?? forms.other;
  return form.replace('{n}', n.toLocaleString('en-US'));
}

/**
 * What one reader sees as one character: a flag (two regional letters), a letter with its
 * tashkeel, an emoji with its variation, skin tone and the ones joined to it (👨‍👩‍👧).
 */
const MARKS = '(?:\\p{M}|\\u{FE0F}|[\\u{1F3FB}-\\u{1F3FF}])*';
const CLUSTERS = new RegExp(
  `[\\u{1F1E6}-\\u{1F1FF}]{2}|\\P{M}${MARKS}(?:\\u200d\\P{M}${MARKS})*|\\p{M}+`,
  'gu',
);

/**
 * At most `max` of a text's length for where it is kept (a column, a log), never half an emoji at its
 * end: `slice` leaves one, and the database refuses the whole record for it. A text people read is
 * cut by `truncateText`.
 */
export const cutText = (text: string, max: number): string =>
  text.slice(0, max).replace(/[\ud800-\udbff]$/, '');

/**
 * At most `max` characters as a reader counts them, ending with `ellipsis` when cut, never
 * splitting a letter from its tashkeel or an emoji in two (which `slice` does: «محمّ» + a lone
 * shadda, or half a surrogate pair that shows as �). Trailing spaces before the ellipsis go.
 */
export function truncateText(text: string, max: number, ellipsis = '…'): string {
  const clusters = text.match(CLUSTERS) ?? [];
  if (clusters.length <= max) return text;
  const keep = Math.max(0, max - [...ellipsis].length);
  return clusters.slice(0, keep).join('').trimEnd() + ellipsis;
}
