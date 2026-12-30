// @vitest-environment node
import type { SiteApi } from '@starter/api-client';
import type { FeedItem, Site, SitemapEntry } from '@starter/api-types';
import { describe, expect, it, vi } from 'vitest';
import { options, optionsWith } from '../test/site';
import {
  feedXml,
  indexNowResponse,
  robotsTxt,
  rssResponse,
  sitemapResponse,
  sitemapUrls,
} from './feeds.server';

const SITE_URL = 'https://acme.sa';
const enc = encodeURIComponent;

const entries: SitemapEntry[] = [
  {
    kind: 'page',
    locale: 'ar',
    slug: 'من-نحن',
    path: `/${enc('من-نحن')}`,
    updatedAt: '2026-12-10T09:00:00.000Z',
    alternates: [{ locale: 'en', slug: 'about', path: '/en/company/about' }],
    images: ['https://media.acme.sa/office.jpg'],
  },
  {
    kind: 'page',
    locale: 'en',
    slug: 'about',
    path: '/en/company/about',
    updatedAt: '2026-12-11T09:00:00.000Z',
    alternates: [{ locale: 'ar', slug: 'من-نحن', path: `/${enc('من-نحن')}` }],
    images: [],
  },
  {
    kind: 'post',
    locale: 'ar',
    slug: 'أهلا-بكم',
    path: `/blog/${enc('أهلا-بكم')}`,
    updatedAt: '2026-12-12T09:00:00.000Z',
    alternates: [],
    images: [],
  },
  {
    kind: 'category',
    locale: 'ar',
    slug: 'الأخبار',
    path: `/blog/category/${enc('الأخبار')}`,
    updatedAt: '2026-12-09T09:00:00.000Z',
    alternates: [],
    images: [],
  },
];

const site = {
  locale: 'ar',
  name: 'أكمي & شركاه',
  tagline: 'حلول رقمية',
  description: null,
  options,
} as Site;

const feed: FeedItem[] = [
  {
    id: 'a2b5c3d4-0000-4000-8000-000000000001',
    slug: 'أهلا-بكم',
    title: 'أهلًا <بكم>',
    excerpt: 'أول مقالة',
    publishedAt: '2026-12-12T09:00:00.000Z',
    category: 'الأخبار',
    contentHtml: '<p>اقرأ <a href="/about">من نحن</a> و<a href="https://x.com/acme">حسابنا</a></p>',
  },
];

describe('the sitemap', () => {
  it('lists the site’s own pages in both languages, then every entry, absolute', () => {
    const urls = sitemapUrls(entries, SITE_URL);
    expect(urls.map((u) => u.loc)).toEqual([
      'https://acme.sa/',
      'https://acme.sa/en',
      'https://acme.sa/blog',
      'https://acme.sa/en/blog',
      'https://acme.sa/contact',
      'https://acme.sa/en/contact',
      `https://acme.sa/${enc('من-نحن')}`,
      'https://acme.sa/en/company/about',
      `https://acme.sa/blog/${enc('أهلا-بكم')}`,
      `https://acme.sa/blog/category/${enc('الأخبار')}`,
    ]);
    expect(urls[0]?.alternates).toEqual([
      { hreflang: 'ar', href: 'https://acme.sa/' },
      { hreflang: 'en', href: 'https://acme.sa/en' },
      { hreflang: 'x-default', href: 'https://acme.sa/' },
    ]);
    // The blog was last changed with its newest post in that language.
    expect(urls[2]?.lastmod).toBe('2026-12-12T09:00:00.000Z');
    // Its form does not change with the posts.
    expect(urls[4]?.lastmod).toBeNull();
    expect(urls[7]?.alternates).toEqual([
      { hreflang: 'en', href: 'https://acme.sa/en/company/about' },
      { hreflang: 'ar', href: `https://acme.sa/${enc('من-نحن')}` },
      { hreflang: 'x-default', href: `https://acme.sa/${enc('من-نحن')}` },
    ]);
    expect(urls[8]?.alternates).toEqual([]);
  });

  it('leaves out the pages the staff closed', () => {
    const paths = (o: Site['options']) => sitemapUrls([], SITE_URL, o).map((u) => u.loc);
    expect(paths(optionsWith('blog', { enabled: false }))).toEqual([
      'https://acme.sa/',
      'https://acme.sa/en',
      'https://acme.sa/contact',
      'https://acme.sa/en/contact',
    ]);
    expect(paths(optionsWith('contact', { enabled: false }))).toEqual([
      'https://acme.sa/',
      'https://acme.sa/en',
      'https://acme.sa/blog',
      'https://acme.sa/en/blog',
    ]);
  });

  it('answers XML with hreflang links, cached five minutes', async () => {
    const client = {
      sitemap: vi.fn(() => Promise.resolve(entries)),
      details: vi.fn(() => Promise.resolve(site)),
    } as unknown as SiteApi;
    const res = await sitemapResponse(client, SITE_URL);
    expect(res.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300');
    const xml = await res.text();
    expect(xml).toContain('<image:loc>https://media.acme.sa/office.jpg</image:loc>');
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('<loc>https://acme.sa/en/company/about</loc>');
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="x-default"');
  });
});

describe('the RSS feed', () => {
  it('links every post absolutely, keeps its id as the guid, and carries it whole', () => {
    const xml = feedXml(site, feed, SITE_URL, 'ar');
    expect(xml).toContain('<title>أكمي &amp; شركاه</title>');
    expect(xml).toContain('<link>https://acme.sa/</link>');
    expect(xml).toContain('<description>حلول رقمية</description>');
    expect(xml).toContain('<language>ar</language>');
    expect(xml).toContain('<atom:link href="https://acme.sa/rss.xml" rel="self"');
    expect(xml).toContain('<title>أهلًا &lt;بكم&gt;</title>');
    expect(xml).toContain(`<link>https://acme.sa/blog/${enc('أهلا-بكم')}</link>`);
    expect(xml).toContain('<guid isPermaLink="false">a2b5c3d4-0000-4000-8000-000000000001</guid>');
    expect(xml).toContain('<pubDate>Sat, 12 Dec 2026 09:00:00 GMT</pubDate>');
    expect(xml).toContain('<category>الأخبار</category>');
    expect(xml).toContain('<content:encoded><![CDATA[<p>اقرأ <a href="https://acme.sa/about">');
    expect(xml).toContain('<a href="https://x.com/acme">');
  });

  it('answers the English feed for /en/rss.xml', async () => {
    const items = vi.fn(() => Promise.resolve(feed));
    const client = { feed: items } as unknown as SiteApi;
    const res = await rssResponse(client, SITE_URL, { ...site, locale: 'en', name: 'Acme' });
    expect(items).toHaveBeenCalledWith({ locale: 'en' });
    expect(res.headers.get('Content-Type')).toBe('application/rss+xml; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300');
    const xml = await res.text();
    expect(xml).toContain('<atom:link href="https://acme.sa/en/rss.xml"');
    expect(xml).toContain(`<link>https://acme.sa/en/blog/${enc('أهلا-بكم')}</link>`);
  });
});

describe('robots.txt', () => {
  it('closes the whole site, or only to the robots that train AI, when asked', () => {
    expect(robotsTxt(SITE_URL, { hideSite: true, blockAi: false })).toBe(
      'User-agent: *\nDisallow: /\n',
    );
    const text = robotsTxt(SITE_URL, { hideSite: false, blockAi: true });
    expect(text.indexOf('User-agent: GPTBot')).toBeLessThan(text.indexOf('User-agent: *'));
    expect(text).toContain('Sitemap: https://acme.sa/sitemap.xml');
  });

  it('opens everything but previews, and points at the sitemap', () => {
    expect(robotsTxt(SITE_URL)).toBe(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /preview',
        'Disallow: /en/preview',
        '',
        'Sitemap: https://acme.sa/sitemap.xml',
        '',
      ].join('\n'),
    );
  });

  describe('indexNowResponse', () => {
    it('answers the site’s key as text', async () => {
      const client = {
        indexNow: vi.fn(() => Promise.resolve({ key: 'c'.repeat(32) })),
      } as unknown as SiteApi;
      const res = await indexNowResponse(client);
      expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
      expect(await res.text()).toBe('c'.repeat(32));
    });
  });
});
