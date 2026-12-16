import type { Locale } from '@rawasi/shared';
import type { Alternate } from '@starter/api-types';
import { SITE_LOCALES, sitePaths, switchLocale } from '@starter/shared';

/** The same content in a language: its path there. */
export interface LanguageLink {
  locale: Locale;
  path: string;
}

/**
 * What a route's loader data says about its languages: `languages`, the same content in each
 * language that has it (the hreflang links and the language switch), and `switchTo`, where the
 * switch leads when the other language has no such page (its blog, for a category).
 */
export interface Languages {
  languages: LanguageLink[];
  switchTo?: string;
}

export const otherLocale = (locale: Locale): Locale => (locale === 'ar' ? 'en' : 'ar');

/** A page every language has (the home page, the blog, the contact form), in each. */
export const everyLanguage = (path: (locale: Locale) => string): LanguageLink[] =>
  SITE_LOCALES.map((locale) => ({ locale, path: path(locale) }));

/** A page or a post with its translations (`alternates`), as links. */
export function entryLanguages(
  kind: 'page' | 'post',
  entry: { locale: Locale; slug: string; alternates: Alternate[] },
): LanguageLink[] {
  const path = kind === 'post' ? sitePaths.post : sitePaths.page;
  return [entry, ...entry.alternates].map((e) => ({
    locale: e.locale,
    path: path(e.locale, e.slug),
  }));
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isLanguageLink = (v: unknown): v is LanguageLink =>
  isRecord(v) && (v.locale === 'ar' || v.locale === 'en') && typeof v.path === 'string';

/** Whether a route's loader data carries its languages. */
export function hasLanguages(data: unknown): data is Languages {
  return (
    isRecord(data) &&
    Array.isArray(data.languages) &&
    data.languages.every(isLanguageLink) &&
    (data.switchTo === undefined || typeof data.switchTo === 'string')
  );
}

/**
 * Where the language switch leads: the deepest route's translation, else its `switchTo`, else the
 * same path in the other language. `routesData` are the matched routes' loader data, root first.
 */
export function switchPath(routesData: readonly unknown[], pathname: string, to: Locale): string {
  const own = [...routesData].reverse().find(hasLanguages);
  return (
    own?.languages.find((l) => l.locale === to)?.path ?? own?.switchTo ?? switchLocale(pathname, to)
  );
}
