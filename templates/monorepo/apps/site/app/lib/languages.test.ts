import { describe, expect, it } from 'vitest';
import { entryLanguages, everyLanguage, hasLanguages, switchPath } from './languages';

describe('the language switch', () => {
  const post = entryLanguages({
    locale: 'ar',
    path: `/blog/${encodeURIComponent('أهلا-بكم')}`,
    alternates: [{ locale: 'en', slug: 'welcome', path: '/en/blog/welcome' }],
  });

  it('lists an entry in each language it has', () => {
    expect(post).toEqual([
      { locale: 'ar', path: `/blog/${encodeURIComponent('أهلا-بكم')}` },
      { locale: 'en', path: '/en/blog/welcome' },
    ]);
    expect(everyLanguage((l) => (l === 'ar' ? '/contact' : '/en/contact'))).toHaveLength(2);
  });

  it('leads to the translation, else where the page says, else the same path in the other language', () => {
    const root = { locale: 'ar' };
    expect(switchPath([root, { languages: post }], '/blog/x', 'en')).toBe('/en/blog/welcome');
    expect(
      switchPath([root, { languages: [], switchTo: '/en/blog' }], '/blog/category/x', 'en'),
    ).toBe('/en/blog');
    expect(switchPath([root, undefined], '/en/contact', 'ar')).toBe('/contact');
    expect(switchPath([root], '/', 'en')).toBe('/en');
  });

  it('only trusts loader data shaped like languages', () => {
    expect(hasLanguages({ languages: [{ locale: 'fr', path: '/fr' }] })).toBe(false);
    expect(hasLanguages({ languages: [], switchTo: 3 })).toBe(false);
    expect(hasLanguages(null)).toBe(false);
    expect(hasLanguages({ languages: post })).toBe(true);
  });
});
