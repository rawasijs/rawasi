import { describe, expect, it, vi } from 'vitest';
import type { PublicPage } from '@starter/api-types';

const page = vi.fn<(slug: string) => Promise<Partial<PublicPage>>>();
vi.mock('../lib/api.server', () => ({ siteApi: () => ({ page }) }));

const { loader } = await import('./page');
const load = (url: string, slug: string) =>
  loader({ request: new Request(url), params: { slug } } as never) as Promise<unknown>;

describe('a page’s address', () => {
  it('sends the home page’s own address to the site’s root, in its language', async () => {
    page.mockResolvedValue({ slug: 'home', locale: 'en', isHome: true });
    const res = (await load('http://site.test/en/home', 'home')) as Response;
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('/en');
  });

  it('shows any other page', async () => {
    page.mockResolvedValue({
      slug: 'about',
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
