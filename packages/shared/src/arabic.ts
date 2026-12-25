import { normalizeDigits } from './digits';

/*
 * Arabic text for search, defined once and run in two places: `searchKey` here, and
 * `rawasi_search_key(text)` in Postgres (SEARCH_KEY_SQL), so what the database keeps and what a
 * search box sends meet. Every set below is spelled out (never a locale's notion of a letter), so
 * both give the same answer whatever the database's collation.
 */

type Range = readonly [number, number];

/** Invisible format characters: direction marks and isolates, zero-width spaces, BOM, soft hyphen. */
const INVISIBLE: readonly Range[] = [
  [0x00ad, 0x00ad],
  [0x061c, 0x061c],
  [0x180e, 0x180e],
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x2064],
  [0x2066, 0x206f],
  [0xfeff, 0xfeff],
];
/** Tashkeel, Quranic marks and tatweel: decoration, never meaning, in search. */
const DIACRITICS: readonly Range[] = [
  [0x0610, 0x061a],
  [0x064b, 0x065f],
  [0x0670, 0x0670],
  [0x06d6, 0x06ed],
  [0x0640, 0x0640],
];
/** What separates words: punctuation, symbols and spaces (ASCII, Latin-1, Arabic, general). */
const SEPARATORS: readonly Range[] = [
  [0x0009, 0x000d],
  [0x0020, 0x002f],
  [0x003a, 0x0040],
  [0x005b, 0x0060],
  [0x007b, 0x007e],
  [0x00a0, 0x00bf],
  [0x00d7, 0x00d7],
  [0x00f7, 0x00f7],
  [0x060c, 0x060c],
  [0x061b, 0x061b],
  [0x061e, 0x061f],
  [0x066a, 0x066d],
  [0x06d4, 0x06d4],
  [0x2000, 0x206f],
  [0x2e00, 0x2e7f],
  [0x3000, 0x3003],
];
/** One letter for another: hamza seats, taa marbuta, alef maqsura, Persian ya and kaf, digits, case. */
const LATIN_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞ';
const MAP_FROM = `أإآٱةىؤئیک٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹${LATIN_UPPER}`;
const MAP_TO = `ااااهيوييك01234567890123456789${LATIN_UPPER.toLowerCase()}`;
// One for one (Postgres's translate() reads them so): a missing letter would shift the rest.
if ([...MAP_FROM].length !== [...MAP_TO].length)
  throw new Error('arabic: MAP_FROM and MAP_TO differ');
const MAP = new Map([...MAP_FROM].map((c, i) => [c, MAP_TO[i]!]));

const jsClass = (ranges: readonly Range[]) =>
  ranges
    .map(([a, b]) =>
      a === b ? `\\u{${a.toString(16)}}` : `\\u{${a.toString(16)}}-\\u{${b.toString(16)}}`,
    )
    .join('');
const INVISIBLE_RE = new RegExp(`[${jsClass(INVISIBLE)}]`, 'gu');
const DIACRITICS_RE = new RegExp(`[${jsClass(DIACRITICS)}]`, 'gu');
const SEPARATORS_RE = new RegExp(`[${jsClass(SEPARATORS)}]+`, 'gu');

/** Removes tashkeel and tatweel only: «فِلْتَـــر» → «فلتر». */
export function stripDiacritics(input: string): string {
  return input.replace(DIACRITICS_RE, '');
}

export interface NormalizeArabicOptions {
  /** Drop «ال» at the start of each word longer than three letters (default true). */
  dropArticle?: boolean;
}

/**
 * Arabic text for matching, so «سيّارة الإسعاف» and «سياره اسعاف» meet:
 *
 *   1. NFKC (presentation forms and ligatures copied from PDFs become plain letters)
 *   2. invisible characters removed (direction marks, zero-width spaces, BOM)
 *   3. Arabic-Indic and Persian digits → Latin; tashkeel and tatweel removed
 *   4. أ إ آ ٱ → ا · ة → ه · ى ی → ي · ؤ → و · ئ → ي · ک → ك · Latin letters lower-cased
 *   5. punctuation, symbols and spaces → one space
 *   6. with `dropArticle` (the default), «ال» dropped at the start of each word longer than three
 *      letters
 *
 * Stored text and searched text must go through the same options: `searchKey` for search.
 */
export function normalizeArabic(input: string, options: NormalizeArabicOptions = {}): string {
  const { dropArticle = true } = options;
  const text = [...input.normalize('NFKC').replace(INVISIBLE_RE, '').replace(DIACRITICS_RE, '')]
    .map((c) => MAP.get(c) ?? c)
    .join('')
    .replace(SEPARATORS_RE, ' ')
    .trim();
  if (!dropArticle) return text;
  return text
    .split(' ')
    .map((w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w))
    .join(' ');
}

/**
 * What a search matches on: «احمد» finds «أحمد»، «سياره» finds «السيّارة». Keep the column with
 * `rawasi_search_key` (SEARCH_KEY_SQL) and match `contains: searchKey(q)`: one definition, two
 * places, the same answer.
 */
export function searchKey(input: string): string {
  return normalizeArabic(input, { dropArticle: false });
}

/** Postgres's bracket expression for a set: every character as an escape, ranges as ranges. */
const sqlClass = (ranges: readonly Range[]) =>
  ranges
    .map(([a, b]) => {
      const u = (n: number) => `\\u${n.toString(16).padStart(4, '0')}`;
      return a === b ? u(a) : `${u(a)}-${u(b)}`;
    })
    .join('');

/**
 * `rawasi_search_key(text)` for Postgres 13 or newer: `searchKey`, step for step, from the same
 * sets. Put it in a migration, then keep a generated column with it:
 *
 *   search_text text GENERATED ALWAYS AS (rawasi_search_key(name || ' ' || email)) STORED
 */
export const SEARCH_KEY_SQL = `CREATE OR REPLACE FUNCTION rawasi_search_key(input text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE RETURNS NULL ON NULL INPUT AS $$
  SELECT btrim(regexp_replace(
    translate(
      regexp_replace(regexp_replace(normalize(input, NFKC), '[${sqlClass(INVISIBLE)}]', '', 'g'),
        '[${sqlClass(DIACRITICS)}]', '', 'g'),
      '${MAP_FROM}', '${MAP_TO}'),
    '[${sqlClass(SEPARATORS)}]+', ' ', 'g'), ' ')
$$;`;

/** A set for MySQL's and MariaDB's regular expressions, its backslashes doubled for a SQL string. */
const mysqlClass = (ranges: readonly Range[]) =>
  ranges
    .map(([a, b]) => {
      const x = (n: number) => `\\\\x{${n.toString(16).padStart(4, '0')}}`;
      return a === b ? x(a) : `${x(a)}-${x(b)}`;
    })
    .join('');

/**
 * `searchKey` as one expression for MySQL 8 and MariaDB 10.6 or newer, from the same sets (their
 * generated columns cannot call a function of one's own). `sql` is the text it is made from: a
 * column, a CONCAT of several.
 *
 *   search_text TEXT GENERATED ALWAYS AS (${mysqlSearchKey('`name`')}) STORED
 *
 * One step is Postgres's alone: these databases have no NFKC, so a presentation form copied from
 * a PDF («ﻻ») stays as it is.
 */
export function mysqlSearchKey(sql: string): string {
  const plain = `LOWER(REGEXP_REPLACE(${sql}, '[${mysqlClass([...INVISIBLE, ...DIACRITICS])}]', ''))`;
  // The letters LOWER leaves as they are: every pair that is not a capital's.
  const letters = [...MAP].filter(([from]) => !LATIN_UPPER.includes(from));
  const mapped = letters.reduce((e, [from, to]) => `REPLACE(${e}, '${from}', '${to}')`, plain);
  return `TRIM(REGEXP_REPLACE(${mapped}, '[${mysqlClass(SEPARATORS)}]+', ' '))`;
}

/**
 * Invisible characters that only cause trouble in what people type (not ZWJ or ZWNJ: they join), and
 * what no database keeps in a text: U+0000, and half an emoji (a surrogate on its own), left by a
 * text cut in the middle of one. The other controls stay: a barcode's fields are parted by one.
 */
const STRAY: readonly Range[] = [
  [0x0000, 0x0000],
  [0xd800, 0xdfff],
  ...INVISIBLE.flatMap(([a, b]): Range[] =>
    a <= 0x200c && b >= 0x200d
      ? [
          [a, 0x200b],
          [0x200e, b],
        ]
      : [[a, b]],
  ),
];
const STRAY_RE = new RegExp(`[${jsClass(STRAY)}]`, 'gu');

/**
 * Letters as a PDF draws them, one code for each shape («ﺃ», «ﺣ», «ﻻ»): the plain letter is meant.
 * Not the signs written as one («ﷺ», «ﷲ»), which are what their writer chose.
 */
const SHAPES_RE = /[\u{fb50}-\u{fbb1}\u{fbd3}-\u{fbff}\u{fe80}-\u{fefc}]/gu;

/**
 * What a person typed or pasted, cleaned the same way every time: NFC, the direction marks,
 * zero-width spaces and BOM that come with text copied from chats and PDFs removed (with U+0000 and
 * half an emoji, which no database keeps), the letter shapes a PDF is copied with made plain letters,
 * and trimmed. «أحمد\u200f», «ﺃﺣﻤﺪ» and «أحمد» are then the same name. Letters, digits and line
 * breaks are kept.
 */
export function cleanText(input: string): string {
  return input
    .normalize('NFC')
    .replace(STRAY_RE, '')
    .replace(SHAPES_RE, (c) => c.normalize('NFKC'))
    .trim();
}

const NUMERIC = /^[\s0-9٠-٩۰-۹.,٫٬+\-/:()%]*[0-9٠-٩۰-۹][\s0-9٠-٩۰-۹.,٫٬+\-/:()%]*$/;

/**
 * A value made only of digits and their marks (an amount, a mobile, a date, a code) with Latin
 * digits: «١٢٬٥٠٠٫٧٥» → «12,500.75», «٠٥٥١٢٣٤٥٦٧» → «0551234567», «٢٠٢٦-١٢-١٩» → «2026-12-19».
 * Anything with a letter is left as it is.
 */
export function latinNumeric(input: string): string {
  if (!NUMERIC.test(input)) return input;
  return normalizeDigits(input).replace(/٫/g, '.').replace(/٬/g, ',');
}
