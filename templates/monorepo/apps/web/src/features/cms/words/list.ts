import type { ChangeCmsWord, CmsWord } from '@starter/api-types';
import { partsOf, wordsIn } from '@starter/shared';
import { siteAr, siteEn, SITE_WORDS_ELSEWHERE, type Strings } from '@starter/strings';
import type { Words } from '../words';

/** The parts of the site, by their names in the strings. */
export type Group = keyof Strings['cms']['words']['groups'];

/** A word the site says by itself: where it is said, and what it says until the staff write theirs. */
export interface SiteWord {
  key: string;
  /** The part of the site it is in (`blog`, `footer`): the first name of its key. */
  group: Group;
  usual: Words;
  /** What the site puts in it as it is shown: `name` of `{{name}}`. */
  parts: string[];
}

const english = new Map(wordsIn(siteEn).map((w) => [w.key, w.text]));

/** Every word the staff may write, in the order the site has them. */
export const SITE_WORDS: readonly SiteWord[] = wordsIn(siteAr)
  .filter(({ key }) => !SITE_WORDS_ELSEWHERE.some((x) => key === x || key.startsWith(`${x}.`)))
  .map(({ key, text }) => {
    const en = english.get(key) ?? '';
    return {
      key,
      group: key.split('.')[0] as Group,
      usual: { ar: text, en },
      parts: [...new Set([...partsOf(text), ...partsOf(en)])],
    };
  });

export const GROUPS = [...new Set(SITE_WORDS.map((w) => w.group))];

/** The words as they are typed, by their key: what is not written is the site's own. */
export type TypedWords = Readonly<Record<string, Words>>;

export const typedOf = (changed: CmsWord[]): TypedWords =>
  Object.fromEntries(changed.map(({ key, ar, en }) => [key, { ar: ar ?? '', en: en ?? '' }]));

/** What to save: only what was changed here, so what someone else wrote meanwhile stays. */
export function changesOf(first: TypedWords, now: TypedWords): ChangeCmsWord[] {
  return Object.entries(now).flatMap(([key, value]) => {
    const change: ChangeCmsWord = { key };
    for (const l of ['ar', 'en'] as const) {
      const text = value[l].trim();
      if (text !== (first[key]?.[l] ?? '')) change[l] = text || null;
    }
    return 'ar' in change || 'en' in change ? [change] : [];
  });
}
