import { describe, expect, it } from 'vitest';
import { pathIn, placeOf, plainPath } from '../site-pages';

describe('placeOf', () => {
  it('knows the site’s own pages in both languages', () => {
    expect(placeOf('/')).toEqual({ kind: 'own', key: 'home', locale: 'ar' });
    expect(placeOf('/en')).toEqual({ kind: 'own', key: 'home', locale: 'en' });
    expect(placeOf('/blog')).toEqual({ kind: 'own', key: 'blog', locale: 'ar' });
    expect(placeOf('/en/contact')).toEqual({ kind: 'own', key: 'contact', locale: 'en' });
  });

  it('knows a page, a post and a category by their addresses', () => {
    expect(placeOf('/من-نحن')).toEqual({
      kind: 'page',
      locale: 'ar',
      slug: 'من-نحن',
      folder: null,
    });
    expect(placeOf('/en/about')).toEqual({
      kind: 'page',
      locale: 'en',
      slug: 'about',
      folder: null,
    });
    expect(placeOf('/blog/خبر')).toEqual({ kind: 'post', locale: 'ar', slug: 'خبر' });
    expect(placeOf('/en/blog/category/news')).toEqual({
      ...{ kind: 'category', locale: 'en' },
      slug: 'news',
    });
  });

  it('knows the contacts and what is always there', () => {
    expect(placeOf('/whatsapp')).toEqual({ kind: 'contact', contact: 'whatsapp' });
    expect(placeOf('/blog/tag/vision 2030')).toEqual({ kind: 'own', key: 'blog', locale: 'ar' });
    for (const path of ['/rss.xml', '/en/rss.xml', '/api/v1/x', '/a/b.pdf'])
      expect(placeOf(path), path).toEqual({ kind: 'site' });
  });

  it('finds nothing at an address the site has no such pages at', () => {
    for (const path of ['/about/team/x', '/blog/a/b', '/en/a/b/c', '/blog/category', '/search/a'])
      expect(placeOf(path).kind, path).not.toBe('page');
    expect(placeOf('/about/team/x')).toEqual({ kind: 'none' });
  });

  it('knows a page in a folder', () => {
    const web = { kind: 'page', slug: 'web', folder: 'services' };
    expect(placeOf('/services/web')).toEqual({ ...web, locale: 'ar' });
    expect(placeOf('/en/services/web')).toEqual({ ...web, locale: 'en' });
    expect(plainPath('page', 'en', 'web', 'services')).toBe('/en/services/web');
  });

  it('writes an address the way links are compared', () => {
    expect(plainPath('page', 'ar', 'من-نحن')).toBe('/من-نحن');
    expect(plainPath('post', 'en', 'hello')).toBe('/en/blog/hello');
    expect(plainPath('category', 'ar', 'news')).toBe('/blog/category/news');
    expect(pathIn('en', '/')).toBe('/en');
    for (const kind of ['page', 'post', 'category'] as const)
      expect(placeOf(plainPath(kind, 'en', 'x'))).toMatchObject({ kind, locale: 'en', slug: 'x' });
  });
});
