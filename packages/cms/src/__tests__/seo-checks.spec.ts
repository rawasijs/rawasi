import { describe, expect, it } from 'vitest';
import {
  jsonLd,
  pageTitle,
  seoChecks,
  seoScore,
  pointOfMapLink,
  structuredData,
  type Block,
  type SeoCheckInput,
} from '../index';

const good: SeoCheckInput = {
  siteName: 'دورك',
  seoTitle: 'بيجر رقمي للمطاعم والكافيهات بدون أجهزة',
  title: 'الرئيسية',
  seoDescription: 'و'.repeat(120),
  fallbackDescription: '',
  hasImage: true,
  translated: true,
  noindex: false,
  words: 400,
  imagesWithoutAlt: 0,
};
const codes = (change: Partial<SeoCheckInput>) =>
  seoChecks({ ...good, ...change }).map((c) => c.code);

describe('pageTitle', () => {
  it('writes a title in the site’s pattern, and never names the site twice', () => {
    expect(pageTitle('من نحن', 'دورك')).toBe('من نحن | دورك');
    expect(pageTitle('من نحن', 'دورك', '{site} — {title}')).toBe('دورك — من نحن');
    expect(pageTitle('عن دورك وفريقه', 'دورك')).toBe('عن دورك وفريقه');
    expect(pageTitle('دورك', 'دورك')).toBe('دورك');
    expect(pageTitle('$& من', 'دورك', 'no place')).toBe('$& من | دورك');
  });
});

describe('seoChecks', () => {
  it('gives a page with everything the whole score', () => {
    expect(seoScore(seoChecks(good))).toBe(100);
  });

  it('puts what is missing first, and measures what will really show', () => {
    const checks = seoChecks({ ...good, seoTitle: null, title: 'الأسعار', seoDescription: ' ' });
    expect(checks[0]).toEqual({ code: 'DESCRIPTION_MISSING', level: 'bad' });
    // «الأسعار | دورك»
    expect(checks[1]).toEqual({ code: 'TITLE_SHORT', level: 'warn', count: 14 });
    expect(seoScore(checks)).toBeLessThan(80);
  });

  it('warns of each thing that holds a page back', () => {
    expect(codes({ seoDescription: null, fallbackDescription: 'أول كلام' })).toContain(
      'DESCRIPTION_AUTO',
    );
    expect(codes({ seoDescription: 'قصير' })).toContain('DESCRIPTION_SHORT');
    expect(codes({ seoDescription: 'و'.repeat(161) })).toContain('DESCRIPTION_LONG');
    expect(codes({ seoTitle: 'و'.repeat(61) })).toContain('TITLE_LONG');
    expect(
      codes({ hasImage: false, translated: false, noindex: true, words: 20, imagesWithoutAlt: 2 }),
    ).toEqual(
      expect.arrayContaining([
        'IMAGE_MISSING',
        'TRANSLATION_MISSING',
        'HIDDEN',
        'WORDS_FEW',
        'ALT_MISSING',
      ]),
    );
  });
});

describe('structuredData', () => {
  const site = { name: 'دورك', url: 'https://dorak.example', accounts: ['https://x.com/dorak'] };
  const types = (data: object) =>
    (data as { '@graph': { '@type': string }[] })['@graph'].map((t) => t['@type']);

  it('says who the site is, what the page is, the way to it and its questions', () => {
    const blocks: Block[] = [{ type: 'faq', items: [{ question: 'س؟', answer: '**نعم**' }] }];
    const data = structuredData({
      site: { ...site, type: 'Restaurant' },
      locale: 'ar',
      page: { kind: 'page', title: 'الأسعار', url: 'https://dorak.example/pricing' },
      trail: [
        { name: 'دورك', url: site.url },
        { name: 'الأسعار', url: 'https://dorak.example/pricing' },
      ],
      blocks,
    });
    expect(types(data)).toEqual(['Restaurant', 'WebPage', 'BreadcrumbList', 'FAQPage']);
    expect(JSON.stringify(data)).toContain('"text":"نعم"');
    expect(JSON.stringify(data)).not.toContain('null');
  });

  it('names the site on its home page, and an article’s dates and writer', () => {
    const page = { title: 'س', url: 'https://dorak.example/blog/x' };
    expect(types(structuredData({ site, locale: 'ar', page: { ...page, kind: 'home' } }))).toEqual([
      'Organization',
      'WebSite',
      'WebPage',
    ]);
    const post = structuredData({
      site,
      locale: 'ar',
      page: { ...page, kind: 'post', publishedAt: '2026-12-01T00:00:00Z', author: 'سارة' },
    });
    expect(JSON.stringify(post)).toContain('"headline":"س"');
    expect(JSON.stringify(post)).toContain('"author":{"@type":"Person","name":"سارة"}');
  });

  it('cannot close the script it is written in', () => {
    expect(jsonLd({ a: '</script><script>alert(1)' })).not.toContain('</script>');
  });

  it('tells where a business people walk into is, and when it is open', () => {
    const data = structuredData({
      site: {
        name: 'قهوة المساء',
        url: 'https://masa.sa',
        type: 'Restaurant',
        address: 'طريق الملك فهد',
        business: {
          city: 'الرياض',
          geo: { lat: 24.7136, lng: 46.6753 },
          priceRange: '$$',
          hours: [
            { days: ['Sa', 'Su', 'Mo'], opens: '07:00', closes: '01:00' },
            { days: [], opens: '09:00', closes: '10:00' },
          ],
        },
      },
      locale: 'ar',
      page: { kind: 'home', title: 'قهوة المساء', url: 'https://masa.sa' },
    }) as { '@graph': Record<string, unknown>[] };
    expect(data['@graph'][0]).toMatchObject({
      '@type': 'Restaurant',
      address: { '@type': 'PostalAddress', addressLocality: 'الرياض', addressCountry: 'SA' },
      geo: { latitude: 24.7136, longitude: 46.6753 },
      priceRange: '$$',
      openingHoursSpecification: [
        { dayOfWeek: ['Saturday', 'Sunday', 'Monday'], opens: '07:00', closes: '01:00' },
      ],
    });
    const company = structuredData({
      site: { name: 'x', url: 'https://x.sa', type: 'Organization', business: { priceRange: '$' } },
      locale: 'ar',
      page: { kind: 'home', title: 'x', url: 'https://x.sa' },
    }) as { '@graph': Record<string, unknown>[] };
    expect(company['@graph'][0]).not.toHaveProperty('priceRange');
  });

  it('reads the point a map link shows', () => {
    expect(pointOfMapLink('https://www.google.com/maps/place/x/@24.7136,46.6753,15z')).toEqual({
      lat: 24.7136,
      lng: 46.6753,
    });
    expect(pointOfMapLink('https://maps.google.com/?q=21.4858,39.1925')).toEqual({
      lat: 21.4858,
      lng: 39.1925,
    });
    expect(pointOfMapLink(' 26.43, 50.1 ')).toEqual({ lat: 26.43, lng: 50.1 });
    expect(pointOfMapLink('https://maps.app.goo.gl/abc')).toBeNull();
    expect(pointOfMapLink('120.5, 30')).toBeNull();
  });
});
