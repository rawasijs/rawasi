// @vitest-environment node
import type { SiteApi } from '@starter/api-client';
import type { PageCard } from '@starter/api-types';
import { describe, expect, it, vi } from 'vitest';
import { options, optionsWith } from '../test/site';
import { llmsResponse, llmsTxt } from './llms.server';

const page = (path: string, title: string, excerpt = ''): PageCard => {
  const [slug = '', folder = null] = path.split('/').slice(1).reverse();
  return { id: path, slug, folder: folder === 'en' ? null : folder, path, title, excerpt };
};
const site = {
  locale: 'ar' as const,
  name: 'أكمي',
  tagline: 'أساس ثابت',
  description: 'نبني المواقع\nوالتطبيقات.',
  email: 'hi@acme.sa',
  phone: null,
  whatsapp: '+966551234567',
  offices: [
    { name: 'فرع جدة', address: null, mapUrl: 'https://maps.app.goo.gl/a1', phone: '0123456789' },
  ],
  words: {},
  options,
};
const pages = [
  page('/about', 'من نحن', 'فريق في الرياض.'),
  page('/services', 'خدماتنا'),
  page('/services/web', 'المواقع [جديد]', 'موقع يفهمه عميلك.'),
  page('/case-studies/first', 'أول عمل'),
];

describe('llms.txt', () => {
  it('says what the site is, its pages by folder, and how to reach its people', () => {
    expect(llmsTxt('https://acme.sa', site, pages)).toBe(`# أكمي

> نبني المواقع والتطبيقات.

## الرئيسية
- [أكمي](https://acme.sa/)
- [من نحن](https://acme.sa/about): فريق في الرياض.
- [المدونة](https://acme.sa/blog): أخبارنا ومقالاتنا.
- [تواصل معنا](https://acme.sa/contact): اكتب رسالتك، ونرد عليك في أقرب وقت.

## خدماتنا
- [خدماتنا](https://acme.sa/services)
- [المواقع جديد](https://acme.sa/services/web): موقع يفهمه عميلك.

## case studies
- [أول عمل](https://acme.sa/case-studies/first)

## وسائل التواصل
- البريد الإلكتروني: hi@acme.sa
- واتساب: +966551234567
- فرع جدة · 0123456789 · https://maps.app.goo.gl/a1
`);
  });

  it('leaves out a page of the site that is closed', () => {
    const closed = { ...site, options: optionsWith('blog', { enabled: false }) };
    expect(llmsTxt('https://acme.sa', closed, [])).not.toContain('/blog');
  });

  const client = (seo: { hideSite?: boolean; blockAi?: boolean }, english: PageCard[] = []) =>
    ({
      pages: vi.fn(({ locale }: { locale: string }) =>
        Promise.resolve(locale === 'en' ? english : pages),
      ),
      details: vi.fn(({ locale }: { locale: 'ar' | 'en' }) =>
        Promise.resolve({ ...site, locale, seo: { hideSite: false, blockAi: false, ...seo } }),
      ),
    }) as unknown as SiteApi;

  it('is in English where the site has pages in it, else in Arabic', async () => {
    const arabic = await llmsResponse(client({}), 'https://acme.sa');
    expect(await arabic.text()).toContain('- [من نحن](https://acme.sa/about)');
    expect(arabic.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    const both = client({}, [page('/en/about', 'About us')]);
    const english = await (await llmsResponse(both, 'https://acme.sa')).text();
    expect(english).toContain('- [About us](https://acme.sa/en/about)');
    expect(english).not.toContain('من نحن');
  });

  it.each([{ hideSite: true }, { blockAi: true }])(
    'is not there for a site closed to it: %o',
    async (seo) => {
      expect((await llmsResponse(client(seo), 'https://acme.sa')).status).toBe(404);
    },
  );
});
