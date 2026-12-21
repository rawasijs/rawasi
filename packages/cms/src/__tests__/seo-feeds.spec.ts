import { describe, expect, it } from 'vitest';
import { escapeXml, META_DESCRIPTION_LENGTH, rssXml, seoTags, sitemapXml } from '../index';

describe('seoTags', () => {
  it('writes the title, description, canonical, previews and languages', () => {
    const tags = seoTags({
      title: 'من نحن',
      siteName: 'رواسي',
      description: 'ن'.repeat(200),
      url: 'https://example.com/about',
      image: 'https://example.com/og.jpg',
      locale: 'ar',
      alternates: [{ locale: 'en', url: 'https://example.com/en/about-us' }],
    });
    expect(tags.title).toBe('من نحن | رواسي');
    const content = (key: string) =>
      tags.meta.find((m) => ('name' in m ? m.name : m.property) === key)?.content;
    expect(content('description')!.length).toBeLessThanOrEqual(META_DESCRIPTION_LENGTH);
    expect(content('og:title')).toBe('من نحن');
    expect(content('og:locale')).toBe('ar_SA');
    expect(content('og:locale:alternate')).toBe('en_US');
    expect(content('og:image')).toBe('https://example.com/og.jpg');
    expect(content('twitter:card')).toBe('summary_large_image');
    expect(content('robots')).toBe(
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );
    expect(tags.links).toEqual([
      { rel: 'canonical', href: 'https://example.com/about' },
      { rel: 'alternate', hrefLang: 'ar', href: 'https://example.com/about' },
      { rel: 'alternate', hrefLang: 'en', href: 'https://example.com/en/about-us' },
      { rel: 'alternate', hrefLang: 'x-default', href: 'https://example.com/about' },
    ]);
  });

  it('gives an article its dates, and keeps a preview out of search', () => {
    const tags = seoTags({
      title: 'رواسي',
      siteName: 'رواسي',
      url: 'https://example.com/',
      locale: 'en',
      type: 'article',
      publishedAt: '2026-12-01T09:00:00Z',
      modifiedAt: new Date('2026-12-02T09:00:00Z'),
      noindex: true,
    });
    expect(tags.title).toBe('رواسي');
    expect(tags.meta).toContainEqual({ name: 'robots', content: 'noindex, nofollow' });
    expect(tags.meta).toContainEqual({ name: 'twitter:card', content: 'summary' });
    expect(tags.meta).toContainEqual({
      property: 'article:published_time',
      content: '2026-12-01T09:00:00.000Z',
    });
    expect(tags.meta).toContainEqual({
      property: 'article:modified_time',
      content: '2026-12-02T09:00:00.000Z',
    });
    expect(tags.meta.some((m) => 'name' in m && m.name === 'description')).toBe(false);
    expect(tags.links).toEqual([{ rel: 'canonical', href: 'https://example.com/' }]);
  });
});

describe('feeds', () => {
  it('keeps tabs, new lines and letters beyond the BMP', () => {
    expect(escapeXml('a\tb\nc 😀 \ufffe')).toBe('a\tb\nc 😀 ');
  });

  it('escapes XML and drops what XML cannot hold', () => {
    expect(escapeXml(`<a href="x">'&'</a>\u0001`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;',
    );
  });

  it('writes a sitemap with other languages', () => {
    const xml = sitemapXml([
      {
        loc: 'https://example.com/about',
        lastmod: '2026-12-01T09:00:00Z',
        alternates: [{ hreflang: 'en', href: 'https://example.com/en/about' }],
      },
      { loc: 'https://example.com/?a=1&b=2', images: ['https://cdn.example.com/a.jpg?w=1&h=2'] },
    ]);
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(xml).toContain(
      '<url><loc>https://example.com/about</loc><lastmod>2026-12-01T09:00:00.000Z</lastmod><xhtml:link rel="alternate" hreflang="en" href="https://example.com/en/about"/></url>',
    );
    expect(xml).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    expect(xml).toContain(
      '<url><loc>https://example.com/?a=1&amp;b=2</loc><image:image><image:loc>https://cdn.example.com/a.jpg?w=1&amp;h=2</image:loc></image:image></url>',
    );
  });

  it('writes an RSS feed with whole posts', () => {
    const xml = rssXml({
      title: 'أخبار رواسي',
      link: 'https://example.com/',
      description: 'آخر الأخبار',
      language: 'ar',
      selfUrl: 'https://example.com/rss.xml',
      items: [
        {
          title: 'إطلاق <الموقع>',
          link: 'https://example.com/blog/launch',
          guid: 'post-1',
          publishedAt: '2026-12-01T09:00:00Z',
          description: 'أطلقنا الموقع',
          contentHtml: '<p>نص ]]> غريب</p>',
          categories: ['أخبار'],
        },
        {
          title: 'قديم',
          link: 'https://example.com/blog/old',
          publishedAt: '2026-01-01T09:00:00Z',
        },
      ],
    });
    expect(xml).toContain('<title>إطلاق &lt;الموقع&gt;</title>');
    expect(xml).toContain('<guid isPermaLink="false">post-1</guid>');
    expect(xml).toContain('<guid isPermaLink="true">https://example.com/blog/old</guid>');
    expect(xml).toContain('<pubDate>Tue, 01 Dec 2026 09:00:00 GMT</pubDate>');
    expect(xml).toContain('<lastBuildDate>Tue, 01 Dec 2026 09:00:00 GMT</lastBuildDate>');
    expect(xml).toContain(
      '<content:encoded><![CDATA[<p>نص ]]]]><![CDATA[> غريب</p>]]></content:encoded>',
    );
    expect(xml).toContain('<category>أخبار</category>');
    expect(xml).toContain(
      '<atom:link href="https://example.com/rss.xml" rel="self" type="application/rss+xml"/>',
    );
    expect(
      rssXml({ title: 't', link: 'l', description: 'd', language: 'en', items: [] }),
    ).not.toContain('lastBuildDate');
  });
});
