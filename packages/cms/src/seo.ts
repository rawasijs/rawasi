import type { Locale } from '@rawasi/shared';
import { truncateText } from './text';

/** The length search engines show of a description. */
export const META_DESCRIPTION_LENGTH = 160;

export interface SeoInput {
  /** The page's own title (the site's name is added after it). */
  title: string;
  siteName: string;
  /** How a title is written: `{title} | {site}` unless the site says otherwise. */
  titlePattern?: string | null;
  /** Falls back to nothing: a description is never invented. */
  description?: string | null;
  /** The address of this page, absolute: the canonical link and `og:url`. */
  url: string;
  /** An absolute image address for link previews (WhatsApp, X, LinkedIn). */
  image?: string | null;
  imageAlt?: string | null;
  locale: Locale;
  /** `article` for a post: its dates are given then. */
  type?: 'website' | 'article';
  publishedAt?: string | Date | null;
  modifiedAt?: string | Date | null;
  /** The same page in the other languages (hreflang); the Arabic one is also x-default. */
  alternates?: { locale: Locale; url: string }[];
  /** Kept out of search engines (a preview, a search results page). */
  noindex?: boolean;
}

/** A `<meta>`: by `name` (description, robots, twitter:*) or by `property` (og:*, article:*). */
export type MetaTag = { name: string; content: string } | { property: string; content: string };

export interface LinkTag {
  rel: 'canonical' | 'alternate';
  href: string;
  hrefLang?: string;
}

export const TITLE_PATTERN = '{title} | {site}';

/**
 * A page's `<title>`: its own in the site's pattern, or the site's name alone for a page with none
 * of its own. A title that already names the site is left as it is.
 */
export function pageTitle(title: string, siteName: string, pattern?: string | null): string {
  if (!title || title === siteName) return siteName;
  if (siteName && title.includes(siteName)) return title;
  const shape = pattern?.includes('{title}') ? pattern : TITLE_PATTERN;
  return shape.replace('{site}', () => siteName).replace('{title}', () => title);
}

const OG_LOCALES: Record<Locale, string> = { ar: 'ar_SA', en: 'en_US' };

const iso = (value: string | Date | null | undefined): string | null => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** The robots tag of a page search engines may show: its picture large, all of its words. */
export const INDEXED =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

/**
 * What a page's `<head>` says about it: the title («title | site»), the description, the canonical
 * address and its other languages, Open Graph and Twitter cards for link previews, and article
 * dates. One function for every page, so none forgets a tag.
 */
export function seoTags(input: SeoInput): { title: string; meta: MetaTag[]; links: LinkTag[] } {
  const title = pageTitle(input.title, input.siteName, input.titlePattern);
  const description = input.description
    ? truncateText(input.description, META_DESCRIPTION_LENGTH)
    : '';
  const meta: MetaTag[] = [];
  const add = (key: 'name' | 'property', id: string, content: string | null | undefined) => {
    if (content) meta.push(key === 'name' ? { name: id, content } : { property: id, content });
  };
  add('name', 'description', description);
  // What may be found may also show its picture large, and its words and films whole.
  add('name', 'robots', input.noindex ? 'noindex, nofollow' : INDEXED);
  add('property', 'og:type', input.type ?? 'website');
  add('property', 'og:site_name', input.siteName);
  add('property', 'og:title', input.title || input.siteName);
  add('property', 'og:description', description);
  add('property', 'og:url', input.url);
  add('property', 'og:locale', OG_LOCALES[input.locale]);
  for (const alt of input.alternates ?? [])
    if (alt.locale !== input.locale) add('property', 'og:locale:alternate', OG_LOCALES[alt.locale]);
  add('property', 'og:image', input.image);
  if (input.image) add('property', 'og:image:alt', input.imageAlt ?? input.title);
  add('name', 'twitter:card', input.image ? 'summary_large_image' : 'summary');
  add('name', 'twitter:title', input.title || input.siteName);
  add('name', 'twitter:description', description);
  add('name', 'twitter:image', input.image);
  if (input.type === 'article') {
    add('property', 'article:published_time', iso(input.publishedAt));
    add('property', 'article:modified_time', iso(input.modifiedAt));
  }

  const links: LinkTag[] = [{ rel: 'canonical', href: input.url }];
  const alternates = input.alternates ?? [];
  if (alternates.length > 0) {
    const all = alternates.some((a) => a.locale === input.locale)
      ? alternates
      : [{ locale: input.locale, url: input.url }, ...alternates];
    for (const a of all) links.push({ rel: 'alternate', hrefLang: a.locale, href: a.url });
    const arabic = all.find((a) => a.locale === 'ar');
    if (arabic) links.push({ rel: 'alternate', hrefLang: 'x-default', href: arabic.url });
  }
  return { title, meta, links };
}
