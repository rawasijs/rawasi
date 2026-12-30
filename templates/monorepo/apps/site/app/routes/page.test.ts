import { HttpError } from '@rawasi/http';
import { describe, expect, it, vi } from 'vitest';
import type { PublicPage } from '@starter/api-types';

const page = vi.fn<(slug: string) => Promise<Partial<PublicPage>>>();
const redirect = vi.fn((_: string) => Promise.reject(HttpError.fromBody(404, null)));
vi.mock('../lib/api.server', () => ({ siteApi: () => ({ page, redirect }) }));

const { loader } = await import('./page');
const load = (url: string, slug: string) =>
  loader({
    request: new Request(url),
    url: new URL(url),
    params: { slug },
  } as never) as Promise<unknown>;

describe('a page’s address', () => {
  it('sends the home page’s own address to the site’s root, in its language', async () => {
    page.mockResolvedValue({ slug: 'home', path: '/en', locale: 'en', isHome: true });
    const res = (await load('http://site.test/en/home', 'home')) as Response;
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('/en');
  });

  it('sends a page in a folder to its one address, whatever folder was asked for', async () => {
    const path = `/${encodeURIComponent('خدماتنا')}/web`;
    const inFolder = { slug: 'web', path, locale: 'ar' as const, alternates: [], blocks: [] };
    page.mockResolvedValue({ ...inFolder, isHome: false });
    for (const from of ['http://site.test/web?ref=1', 'http://site.test/work/web?ref=1']) {
      const res = (await load(from, 'web')) as Response;
      expect([res.status, res.headers.get('Location')]).toEqual([301, `${path}?ref=1`]);
    }
    const data = (await load('http://site.test/خدماتنا/web', 'web')) as { languages: unknown };
    expect(data.languages).toEqual([{ locale: 'ar', path }]);
  });

  it('shows any other page', async () => {
    page.mockResolvedValue({
      slug: 'about',
      path: '/about',
      locale: 'ar',
      isHome: false,
      alternates: [],
      blocks: [],
    });
    const data = (await load('http://site.test/about', 'about')) as { page: { slug: string } };
    expect(data.page.slug).toBe('about');
    expect(page).toHaveBeenLastCalledWith('about', { locale: 'ar' });
  });
});
