import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { recordOf } from '../common/content';

/** The words the staff put in place of the site's own, by language and key (`blog.readMore`). */
export type ChangedWords = Record<Locale, Record<string, string>>;

/** A word's key: its place in the site's words (`SITE_STRINGS` in packages/strings). */
export const WORD_KEY = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){0,5}$/i;
export const WORD_MAX = 1000;
/** Far more than a site has: what is stored stays a page's worth. */
export const WORDS_MAX = 1000;

/** What is stored, whole: anything that is not a word of a key left out. */
export function readWords(stored: Prisma.JsonValue | null | undefined): ChangedWords {
  const s = recordOf(stored);
  const inIt = (locale: Locale) =>
    Object.fromEntries(
      Object.entries(recordOf(s[locale])).filter(
        (entry): entry is [string, string] =>
          WORD_KEY.test(entry[0]) && typeof entry[1] === 'string' && entry[1] !== '',
      ),
    );
  return Object.fromEntries(SUPPORTED_LOCALES.map((l) => [l, inIt(l)])) as ChangedWords;
}
