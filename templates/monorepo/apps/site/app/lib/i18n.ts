import type { Locale } from '@rawasi/shared';
import type { Site } from '@starter/api-types';
import { splitLocale, withWords } from '@starter/shared';
import { SITE_STRINGS, SITE_WORDS_ELSEWHERE, type SiteStrings } from '@starter/strings';
import { useLocation } from 'react-router';
import { useSite } from './site';

export type { SiteStrings };

/** The site's words with the staff's among them, put together once for as long as they are kept. */
const together = new WeakMap<object, SiteStrings>();

/**
 * The site's words in a language, those the staff changed in place of its own (`site.words`, in the
 * same language) wherever the site's details are at hand.
 */
export function stringsFor(locale: Locale, site?: Pick<Site, 'words'> | null): SiteStrings {
  const changed = site?.words;
  const own = SITE_STRINGS[locale];
  if (!changed || Object.keys(changed).length === 0) return own;
  let words = together.get(changed);
  if (!words) {
    const theirs = Object.entries(changed).filter(
      ([key]) => !SITE_WORDS_ELSEWHERE.some((at) => key === at || key.startsWith(`${at}.`)),
    );
    words = withWords(own, Object.fromEntries(theirs));
    together.set(changed, words);
  }
  return words;
}

/** The language of the page shown, from its address: Arabic at the root, English under /en. */
export function useLocale(): Locale {
  return splitLocale(useLocation().pathname).locale;
}

/** The site's words in the language of the page shown. */
export function useStrings(): SiteStrings {
  return stringsFor(useLocale(), useSite());
}

/** A sentence with its `{{name}}` placeholders filled; one not given is left as it is. */
export function t(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : whole,
  );
}

/** The counted words of a section: `minutes` for `minutes_one`, `minutes_other`, … */
export type PluralKey<T> = {
  [K in keyof T]: K extends `${infer Base}_other` ? Base : never;
}[keyof T];

/**
 * The form of a counted word the language's rules pick (`Intl.PluralRules`: Arabic has zero,
 * one, two, few, many and other), `{{count}}` filled. A `_zero` form, when there is one, is used
 * for none in every language, as i18next does.
 */
export function plural<T extends Record<string, unknown>>(
  locale: Locale,
  words: T,
  key: PluralKey<T>,
  count: number,
): string {
  const name = String(key);
  const category =
    count === 0 && typeof words[`${name}_zero`] === 'string'
      ? 'zero'
      : new Intl.PluralRules(locale).select(count);
  const form = words[`${name}_${category}`] ?? words[`${name}_other`];
  return t(typeof form === 'string' ? form : '', { count });
}
