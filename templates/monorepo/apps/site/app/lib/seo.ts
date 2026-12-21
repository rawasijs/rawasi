import { seoTags, structuredData } from '@rawasi/cms';
import type { Locale } from '@rawasi/shared';
import { sitePaths } from '@starter/shared';
import type { Block, MediaRef, Site } from '@starter/api-types';
import type { MetaDescriptor } from 'react-router';
import type { LanguageLink } from './languages';

/** An address on the site, absolute: `https://example.sa/blog`. */
export const absoluteUrl = (siteUrl: string, path: string) =>
  `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`;

export interface MetaInput {
  site: Pick<Site, 'name' | 'description' | 'logo'> & Partial<Site>;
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
  /** What the page is, for search engines (none: nothing is said of it). */
  kind?: 'home' | 'page' | 'post' | 'list';
  author?: string | null;
  /** Its body: the questions it answers are told to search engines. */
  blocks?: readonly Block[];
}

/** Every tag a page's `<head>` needs (`seoTags`), as a route's `meta` returns them. */
export function metaFor(input: MetaInput): MetaDescriptor[] {
  const image = input.image ?? input.site.logo;
  const tags = seoTags({
    title: input.title,
    siteName: input.site.name,
    titlePattern: input.site.seo?.titlePattern,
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
    noindex: input.noindex || input.site.seo?.hideSite,
  });
  const home = absoluteUrl(input.siteUrl, sitePaths.home(input.locale));
  const url = absoluteUrl(input.siteUrl, input.path);
  const said = input.kind && {
    'script:ld+json': structuredData({
      site: {
        name: input.site.name,
        url: input.siteUrl,
        logo: input.site.logo?.url,
        description: input.site.description,
        type: input.site.seo?.organizationType,
        email: input.site.email,
        phone: input.site.phone ?? input.site.whatsapp,
        address: input.site.address,
        accounts: Object.values(input.site.social ?? {}).filter((a) => typeof a === 'string'),
        business: input.site.seo?.business,
      },
      locale: input.locale,
      page: {
        kind: input.kind,
        title: input.title,
        url,
        description: input.description,
        image: image?.url,
        publishedAt: input.publishedAt,
        modifiedAt: input.modifiedAt,
        author: input.author,
      },
      trail:
        input.kind === 'home'
          ? undefined
          : [
              { name: input.site.name, url: home },
              { name: input.title, url },
            ],
      blocks: input.blocks,
    }),
  };
  return [
    { title: tags.title },
    ...(said ? [said] : []),
    ...tags.meta,
    ...tags.links.map((l) =>
      l.hrefLang
        ? { tagName: 'link' as const, rel: l.rel, href: l.href, hrefLang: l.hrefLang }
        : { tagName: 'link' as const, rel: l.rel, href: l.href },
    ),
  ];
}
