import { rssXml, sitemapXml, type SitemapUrl } from '@rawasi/cms';
import type { Locale } from '@rawasi/shared';
import type { SiteApi } from '@starter/api-client';
import type { FeedItem, Site, SitemapEntry } from '@starter/api-types';
import { SITE_LOCALES, sitePaths } from '@starter/shared';
import { CACHE } from './cache';
import { isOpen } from './options';
import { absoluteUrl } from './seo';

const PATHS = { page: sitePaths.page, post: sitePaths.post, category: sitePaths.category };

/** A text file's answer: its type, cached five minutes. */
function file(body: string, type: string): Response {
  return new Response(body, {
    headers: { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': CACHE.file },
  });
}

/** The hreflang links of an address in each of its languages; the Arabic one is also x-default. */
function hreflang(links: { locale: Locale; href: string }[]): SitemapUrl['alternates'] {
  if (links.length < 2) return [];
  const arabic = links.find((l) => l.locale === 'ar');
  return [
    ...links.map((l) => ({ hreflang: l.locale, href: l.href })),
    ...(arabic ? [{ hreflang: 'x-default', href: arabic.href }] : []),
  ];
}

/**
 * Every address of the site, absolute: the home page, and the blog and the contact page while they
 * are open, in each language; then the pages, posts and categories the API lists, each with its
 * other languages.
 */
export function sitemapUrls(
  entries: readonly SitemapEntry[],
  siteUrl: string,
  options?: Site['options'],
): SitemapUrl[] {
  const url = (path: string) => absoluteUrl(siteUrl, path);
  const newest = (locale: Locale) =>
    entries
      .filter((e) => e.locale === locale && e.kind === 'post')
      .map((e) => e.updatedAt)
      .sort()
      .at(-1) ?? null;
  const fixed = (path: (locale: Locale) => string, listsPosts = true): SitemapUrl[] => {
    const links = SITE_LOCALES.map((locale) => ({ locale, href: url(path(locale)) }));
    return SITE_LOCALES.map((locale) => ({
      loc: url(path(locale)),
      lastmod: listsPosts ? newest(locale) : null,
      alternates: hreflang(links),
    }));
  };
  return [
    ...fixed(sitePaths.home),
    ...(isOpen(options, 'blog') ? fixed((locale) => sitePaths.blog(locale)) : []),
    ...(isOpen(options, 'contact') ? fixed(sitePaths.contact, false) : []),
    ...entries.map((e) => {
      const path = PATHS[e.kind];
      const links = [e, ...e.alternates].map((a) => ({
        locale: a.locale,
        href: url(path(a.locale, a.slug)),
      }));
      return {
        loc: url(path(e.locale, e.slug)),
        lastmod: e.updatedAt,
        alternates: hreflang(links),
        images: e.images,
      };
    }),
  ];
}

/** `/indexnow.txt`: the site's IndexNow key, as text; the API's 404 when IndexNow is off. */
export async function indexNowResponse(client: SiteApi): Promise<Response> {
  const { key } = await client.indexNow();
  return file(key, 'text/plain');
}

/** `/sitemap.xml`. */
export async function sitemapResponse(client: SiteApi, siteUrl: string): Promise<Response> {
  const [entries, { options }] = await Promise.all([client.sitemap(), client.details()]);
  return file(sitemapXml(sitemapUrls(entries, siteUrl, options)), 'application/xml');
}

/** Links inside a post (`href="/about"`) made absolute: feed readers show posts off the site. */
export function absoluteLinks(html: string, siteUrl: string): string {
  return html.replace(/(href|src)="\/(?![/\\])/g, `$1="${siteUrl}/`);
}

export interface FeedSite {
  name: string;
  tagline: string | null;
  description: string | null;
}

/** The RSS feed of a language's newest posts: links absolute, each post whole. */
export function feedXml(
  site: FeedSite,
  items: readonly FeedItem[],
  siteUrl: string,
  locale: Locale,
): string {
  const url = (path: string) => absoluteUrl(siteUrl, path);
  return rssXml({
    title: site.name,
    link: url(sitePaths.home(locale)),
    description: site.description || site.tagline || site.name,
    language: locale,
    selfUrl: url(sitePaths.rss(locale)),
    items: items.map((i) => ({
      title: i.title,
      link: url(sitePaths.post(locale, i.slug)),
      // The post's id: a reader keeps it read when its title or address changes.
      guid: i.id,
      publishedAt: i.publishedAt,
      description: i.excerpt,
      contentHtml: absoluteLinks(i.contentHtml, siteUrl),
      categories: i.category ? [i.category] : [],
    })),
  });
}

/** `/rss.xml`, `/en/rss.xml`. */
export async function rssResponse(
  client: SiteApi,
  siteUrl: string,
  site: FeedSite & { locale: Locale },
): Promise<Response> {
  const { locale } = site;
  const items = await client.feed({ locale });
  return file(feedXml(site, items, siteUrl, locale), 'application/rss+xml');
}

/** Robots that read the web to train AI models, by the names they give themselves. */
const AI_ROBOTS = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'Bytespider',
  'Meta-ExternalAgent',
  'Amazonbot',
  'cohere-ai',
];

/**
 * `/robots.txt`: everything open but previews, and where the sitemap is; the whole site closed, or
 * closed to the robots that train AI, when the admin says so.
 */
export function robotsTxt(
  siteUrl: string,
  seo?: Pick<Site['seo'], 'hideSite' | 'blockAi'>,
): string {
  if (seo?.hideSite) return 'User-agent: *\nDisallow: /\n';
  return [
    ...(seo?.blockAi ? [...AI_ROBOTS.map((r) => `User-agent: ${r}`), 'Disallow: /', ''] : []),
    'User-agent: *',
    'Allow: /',
    ...SITE_LOCALES.map(
      (locale) => `Disallow: ${sitePaths.home(locale).replace(/\/$/, '')}/preview`,
    ),
    '',
    `Sitemap: ${absoluteUrl(siteUrl, '/sitemap.xml')}`,
    '',
  ].join('\n');
}

export async function robotsResponse(client: SiteApi, siteUrl: string): Promise<Response> {
  return file(robotsTxt(siteUrl, (await client.details()).seo), 'text/plain');
}
