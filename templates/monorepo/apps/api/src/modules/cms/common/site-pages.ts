import { SITE_CONTACTS, type SiteContact } from '@rawasi/cms';
import { isLocale, type Locale } from '@rawasi/shared';
import { RESERVED_PAGE_SLUGS } from './cms.constants';

/**
 * The site's own pages (apps/site draws them, the CMS holds no body of theirs): what a link to one
 * is called. A page a project adds to its site goes here too, so links to it are known to open.
 */
export const SITE_PAGES = {
  home: { path: '/', name: { ar: 'الرئيسية', en: 'Home' } },
  blog: { path: '/blog', name: { ar: 'المدونة', en: 'Blog' } },
  contact: { path: '/contact', name: { ar: 'تواصل معنا', en: 'Contact us' } },
  search: { path: '/search', name: { ar: 'البحث', en: 'Search' } },
} as const satisfies Record<string, { path: string; name: Record<Locale, string> }>;
export type SitePageKey = keyof typeof SITE_PAGES;
export const SITE_PAGE_KEYS = Object.keys(SITE_PAGES) as SitePageKey[];

/** Those the options may close, and give a title and a line of their own: all but the home page. */
export const OPTION_PAGES = ['blog', 'contact', 'search'] as const;
export type OptionPageKey = (typeof OPTION_PAGES)[number];

/** What an address of the site is, read from the address alone. */
export type Place =
  | { kind: 'own'; key: SitePageKey; locale: Locale }
  | { kind: 'contact'; contact: SiteContact }
  /** A page's slug is its own in its language, so one asked for in another folder is still known. */
  | { kind: 'page'; locale: Locale; slug: string; folder: string | null }
  | { kind: 'post' | 'category'; locale: Locale; slug: string }
  /** Always there: the feeds, a file. */
  | { kind: 'site' }
  /** Nothing of the site's is at such an address (a redirect may be). */
  | { kind: 'none' };

/** A path in a language: `/blog` stays in Arabic, is `/en/blog` in English. */
export const pathIn = (locale: Locale, path: string) =>
  locale === 'ar' ? path : path === '/' ? `/${locale}` : `/${locale}${path}`;

/** The place at a path written as `sitePathOf` writes it. */
export function placeOf(path: string): Place {
  const [first = '', ...others] = path.split('/').slice(1);
  const prefixed = first !== 'ar' && isLocale(first);
  const locale: Locale = prefixed ? first : 'ar';
  const parts = prefixed ? others : [first, ...others].filter((p, i) => i > 0 || p !== '');
  const inside = `/${parts.join('/')}`;
  const own = SITE_PAGE_KEYS.find((key) => SITE_PAGES[key].path === inside);
  if (own) return { kind: 'own', key: own, locale };
  const contact = Object.entries(SITE_CONTACTS).find(([, at]) => at === path);
  if (contact) return { kind: 'contact', contact: contact[0] as SiteContact };
  const [head = '', second = '', third] = parts;
  if (head === 'blog') {
    if (second === 'category' && third && parts.length === 3)
      return { kind: 'category', locale, slug: third };
    // A tag's posts: the blog's own list.
    if (second === 'tag' && third) return { kind: 'own', key: 'blog', locale };
    return parts.length === 2 ? { kind: 'post', locale, slug: second } : { kind: 'none' };
  }
  if (RESERVED_PAGE_SLUGS.includes(head) || /\.[a-z0-9]{2,5}$/i.test(path)) return { kind: 'site' };
  if (parts.length === 1) return { kind: 'page', locale, slug: head, folder: null };
  return parts.length === 2 && second
    ? { kind: 'page', locale, slug: second, folder: head }
    : { kind: 'none' };
}

/** Where an entry is, as links are compared: its address in letters (`/من-نحن`), not encoded. */
export function plainPath(
  kind: 'page' | 'post' | 'category',
  locale: string,
  slug: string,
  folder?: string | null,
) {
  const page = folder ? `/${folder}/${slug}` : `/${slug}`;
  const inside = { page, post: `/blog/${slug}`, category: `/blog/category/${slug}` };
  return pathIn(locale === 'en' ? 'en' : 'ar', inside[kind]);
}
