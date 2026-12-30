import { isLocale, type Locale } from '@rawasi/shared';

/**
 * The public site's addresses (apps/site), the same scheme the API gives its `url`s in: Arabic at
 * the root, English under `/en`; pages at `/<slug>`, or in a folder at `/<folder>/<slug>`, posts at
 * `/blog/<slug>`. What the API gives has its own `path`: link to that, never to one made here.
 */
export const SITE_LOCALES = ['ar', 'en'] as const satisfies readonly Locale[];

const enc = encodeURIComponent;

/** A path in a language: `/about` stays in Arabic, is `/en/about` in English. */
export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === 'ar') return clean;
  return clean === '/' ? '/en' : `/en${clean}`;
}

export const sitePaths = {
  home: (locale: Locale) => localePath(locale, '/'),
  page: (locale: Locale, slug: string, folder?: string | null) =>
    localePath(locale, `/${folder ? `${enc(folder)}/` : ''}${enc(slug)}`),
  blog: (locale: Locale, page = 1) => localePath(locale, page > 1 ? `/blog?page=${page}` : '/blog'),
  post: (locale: Locale, slug: string) => localePath(locale, `/blog/${enc(slug)}`),
  category: (locale: Locale, slug: string) => localePath(locale, `/blog/category/${enc(slug)}`),
  tag: (locale: Locale, tag: string) => localePath(locale, `/blog/tag/${enc(tag)}`),
  search: (locale: Locale, q?: string) => localePath(locale, q ? `/search?q=${enc(q)}` : '/search'),
  contact: (locale: Locale) => localePath(locale, '/contact'),
  rss: (locale: Locale) => localePath(locale, '/rss.xml'),
};

/** The language a path is in, and the path inside it: `/en/blog` → `en`, `/blog`. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const [, first, ...rest] = pathname.split('/');
  if (first && first !== 'ar' && isLocale(first))
    return { locale: first, path: `/${rest.join('/')}` };
  return { locale: 'ar', path: pathname || '/' };
}

/** The same path in another language (the language switch where no translation is known). */
export const switchLocale = (pathname: string, to: Locale) =>
  localePath(to, splitLocale(pathname).path);
