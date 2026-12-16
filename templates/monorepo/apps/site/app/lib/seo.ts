import { seoTags } from '@rawasi/cms';
import type { Locale } from '@rawasi/shared';
import type { MediaRef, Site } from '@starter/api-types';
import type { MetaDescriptor } from 'react-router';
import type { LanguageLink } from './languages';

/** An address on the site, absolute: `https://example.sa/blog`. */
export const absoluteUrl = (siteUrl: string, path: string) =>
  `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`;

export interface MetaInput {
  site: Pick<Site, 'name' | 'description' | 'logo'>;
  /** The site's own address (SITE_URL), no trailing slash. */
  siteUrl: string;
  locale: Locale;
  /** This page's path (`/blog/…`): the canonical link. */
  path: string;
  /** The page's own title: «title | site» (the site's name alone when they are the same). */
  title: string;
  /** Falls back to the site's description. */
  description?: string | null;
  /** The link preview's picture: the entry's cover, else the site's logo. */
  image?: MediaRef | null;
  type?: 'website' | 'article';
  publishedAt?: string | null;
  modifiedAt?: string | null;
  /** The same page in each language that has it (hreflang, when there are two or more). */
  languages?: LanguageLink[];
  /** Kept out of search engines: search results, previews, a missing page. */
  noindex?: boolean;
}

/** Every tag a page's `<head>` needs (`seoTags`), as a route's `meta` returns them. */
export function metaFor(input: MetaInput): MetaDescriptor[] {
  const image = input.image ?? input.site.logo;
  const tags = seoTags({
    title: input.title,
    siteName: input.site.name,
    description: input.description || input.site.description,
    url: absoluteUrl(input.siteUrl, input.path),
    image: image?.url ?? null,
    imageAlt: image?.alt || null,
    locale: input.locale,
    type: input.type,
    publishedAt: input.publishedAt,
    modifiedAt: input.modifiedAt,
    // Only when another language has the page: one language needs no hreflang.
    alternates:
      input.languages && input.languages.length > 1
        ? input.languages.map((l) => ({
            locale: l.locale,
            url: absoluteUrl(input.siteUrl, l.path),
          }))
        : undefined,
    noindex: input.noindex,
  });
  return [
    { title: tags.title },
    ...tags.meta,
    ...tags.links.map((l) =>
      l.hrefLang
        ? { tagName: 'link' as const, rel: l.rel, href: l.href, hrefLang: l.hrefLang }
        : { tagName: 'link' as const, rel: l.rel, href: l.href },
    ),
  ];
}
