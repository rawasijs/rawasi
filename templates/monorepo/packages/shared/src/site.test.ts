import { describe, expect, it } from 'vitest';
import { fileSize, publishTone, toContentFilter } from './cms';
import { localePath, sitePaths, splitLocale, switchLocale } from './site';

describe('the site’s addresses', () => {
  it('keeps Arabic at the root and English under /en', () => {
    expect(localePath('ar', '/about')).toBe('/about');
    expect(localePath('en', '/about')).toBe('/en/about');
    expect(localePath('en', '/')).toBe('/en');
    expect(localePath('en', 'blog')).toBe('/en/blog');
  });

  it('builds each kind of address, slugs encoded', () => {
    expect(sitePaths.page('ar', 'من-نحن')).toBe(`/${encodeURIComponent('من-نحن')}`);
    expect(sitePaths.post('en', 'hello')).toBe('/en/blog/hello');
    expect(sitePaths.blog('ar', 2)).toBe('/blog?page=2');
    expect(sitePaths.blog('ar')).toBe('/blog');
    expect(sitePaths.category('ar', 'news')).toBe('/blog/category/news');
    expect(sitePaths.tag('en', 'vision 2030')).toBe('/en/blog/tag/vision%202030');
    expect(sitePaths.search('ar', 'أ')).toBe(`/search?q=${encodeURIComponent('أ')}`);
    expect(sitePaths.contact('en')).toBe('/en/contact');
    expect(sitePaths.home('ar')).toBe('/');
    expect(sitePaths.rss('en')).toBe('/en/rss.xml');
  });

  it('reads the language from a path, and switches it', () => {
    expect(splitLocale('/en/blog/x')).toEqual({ locale: 'en', path: '/blog/x' });
    expect(splitLocale('/en')).toEqual({ locale: 'en', path: '/' });
    expect(splitLocale('/blog')).toEqual({ locale: 'ar', path: '/blog' });
    expect(splitLocale('/english-page')).toEqual({ locale: 'ar', path: '/english-page' });
    expect(switchLocale('/blog', 'en')).toBe('/en/blog');
    expect(switchLocale('/en/blog', 'ar')).toBe('/blog');
  });
});

describe('the content lists', () => {
  it('tints each state, reads a view from the URL, sizes files', () => {
    expect(publishTone('published')).toBe('brand');
    expect(publishTone('scheduled')).toBe('amber');
    expect(publishTone('archived')).toBe('stone');
    expect(publishTone('draft')).toBe('plain');
    expect(toContentFilter('scheduled')).toBe('scheduled');
    expect(toContentFilter('x')).toBe('all');
    expect(fileSize(820)).toBe('820 B');
    expect(fileSize(14_336)).toBe('14 KB');
    expect(fileSize(2_516_582)).toBe('2.4 MB');
    expect(fileSize(2 * 1024 * 1024)).toBe('2 MB');
  });
});
