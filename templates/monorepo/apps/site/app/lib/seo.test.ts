import type { MediaRef } from '@starter/api-types';
import type { MetaDescriptor } from 'react-router';
import { describe, expect, it } from 'vitest';
import { seo } from '../test/site';
import { metaFor } from './seo';

const logo: MediaRef = {
  id: '11111111-1111-4111-8111-111111111111',
  url: 'https://media.acme.sa/logo.png',
  name: 'logo.png',
  mime: 'image/png',
  alt: 'شعار أكمي',
  width: 400,
  height: 120,
  poster: null,
};
const site = { name: 'أكمي', description: 'حلول رقمية في المملكة.', logo };

/** The content of the tag with this name or property. */
const tag = (meta: MetaDescriptor[], key: string) =>
  meta.find((m) => ('name' in m && m.name === key) || ('property' in m && m.property === key));
const content = (meta: MetaDescriptor[], key: string) => {
  const found = tag(meta, key);
  return found && 'content' in found ? found.content : undefined;
};
const links = (meta: MetaDescriptor[]) =>
  meta.filter((m) => 'tagName' in m && m.tagName === 'link');

describe('a page’s tags', () => {
  it('describes a post: title with the site’s name, canonical and article dates, its translations', () => {
    const cover = { ...logo, url: 'https://media.acme.sa/cover.jpg', alt: 'الغلاف' };
    const meta = metaFor({
      site,
      siteUrl: 'https://acme.sa',
      locale: 'ar',
      path: '/blog/%D8%A3',
      title: 'أخبارنا',
      description: 'ملخص المقالة',
      image: cover,
      type: 'article',
      publishedAt: '2026-12-01T09:00:00.000Z',
      modifiedAt: '2026-12-02T09:00:00.000Z',
      languages: [
        { locale: 'ar', path: '/blog/%D8%A3' },
        { locale: 'en', path: '/en/blog/news' },
      ],
    });
    expect(meta[0]).toEqual({ title: 'أخبارنا | أكمي' });
    expect(content(meta, 'description')).toBe('ملخص المقالة');
    expect(content(meta, 'og:type')).toBe('article');
    expect(content(meta, 'og:url')).toBe('https://acme.sa/blog/%D8%A3');
    expect(content(meta, 'og:image')).toBe('https://media.acme.sa/cover.jpg');
    expect(content(meta, 'og:image:alt')).toBe('الغلاف');
    expect(content(meta, 'og:locale')).toBe('ar_SA');
    expect(content(meta, 'article:published_time')).toBe('2026-12-01T09:00:00.000Z');
    expect(content(meta, 'twitter:card')).toBe('summary_large_image');
    expect(content(meta, 'robots')).toContain('max-image-preview:large');
    expect(links(meta)).toEqual([
      { tagName: 'link', rel: 'canonical', href: 'https://acme.sa/blog/%D8%A3' },
      { tagName: 'link', rel: 'alternate', href: 'https://acme.sa/blog/%D8%A3', hrefLang: 'ar' },
      { tagName: 'link', rel: 'alternate', href: 'https://acme.sa/en/blog/news', hrefLang: 'en' },
      {
        tagName: 'link',
        rel: 'alternate',
        href: 'https://acme.sa/blog/%D8%A3',
        hrefLang: 'x-default',
      },
    ]);
  });

  it('falls back to the site’s description and logo; the home page is the site’s name alone', () => {
    const meta = metaFor({
      site,
      siteUrl: 'https://acme.sa',
      locale: 'en',
      path: '/en',
      title: 'أكمي',
    });
    expect(meta[0]).toEqual({ title: 'أكمي' });
    expect(content(meta, 'description')).toBe('حلول رقمية في المملكة.');
    expect(content(meta, 'og:image')).toBe('https://media.acme.sa/logo.png');
    expect(content(meta, 'og:type')).toBe('website');
    expect(links(meta)).toEqual([
      { tagName: 'link', rel: 'canonical', href: 'https://acme.sa/en' },
    ]);
  });

  it('adds no hreflang links to a page in one language only', () => {
    const meta = metaFor({
      site,
      siteUrl: 'https://acme.sa',
      locale: 'ar',
      path: '/about',
      title: 'من نحن',
      languages: [{ locale: 'ar', path: '/about' }],
    });
    expect(links(meta)).toEqual([
      { tagName: 'link', rel: 'canonical', href: 'https://acme.sa/about' },
    ]);
    expect(tag(meta, 'og:locale:alternate')).toBeUndefined();
  });

  it('keeps search results and previews out of search engines', () => {
    const meta = metaFor({
      site: { ...site, logo: null },
      siteUrl: 'https://acme.sa',
      locale: 'ar',
      path: '/search',
      title: 'البحث',
      noindex: true,
    });
    expect(content(meta, 'robots')).toBe('noindex, nofollow');
    expect(tag(meta, 'og:image')).toBeUndefined();
    expect(content(meta, 'twitter:card')).toBe('summary');
  });

  it('follows the site’s search settings, and tells search engines what the page is', () => {
    const meta = metaFor({
      site: {
        ...site,
        seo: {
          ...seo,
          titlePattern: '{title} — {site}',
          hideSite: true,
          organizationType: 'Store',
        },
      },
      siteUrl: 'https://acme.sa',
      locale: 'ar',
      path: '/من-نحن',
      title: 'من نحن',
      kind: 'page',
    });
    expect(meta).toContainEqual({ title: 'من نحن — أكمي' });
    expect(content(meta, 'robots')).toBe('noindex, nofollow');
    const said = JSON.stringify(meta.find((m) => 'script:ld+json' in m));
    expect(said).toContain('"@type":"Store"');
    expect(said).toContain('"@type":"BreadcrumbList"');
    const shop = JSON.stringify(
      metaFor({
        site: {
          ...site,
          seo: {
            ...seo,
            organizationType: 'Restaurant',
            business: { hours: [], geo: { lat: 24.7, lng: 46.6 }, priceRange: '$$', city: null },
          },
        },
        siteUrl: 'https://acme.sa',
        locale: 'ar',
        path: '/',
        title: 'أكمي',
        kind: 'home',
      }).find((m) => 'script:ld+json' in m),
    );
    expect(shop).toContain('"GeoCoordinates"');
  });
});
