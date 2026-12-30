import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsPage, CmsPageSummary, CmsPostSummary, Page } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsPagesPage, CmsPostsPage } from '../CmsEntriesPages';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    lookup: vi.fn(),
    cms: {
      pages: { list: vi.fn(), remove: vi.fn(), duplicate: vi.fn() },
      posts: { list: vi.fn(), remove: vi.fn() },
      links: { sources: vi.fn() },
    },
  },
}));

const summary = (over: Partial<CmsPageSummary> = {}): CmsPageSummary => ({
  id: 'p1',
  locale: 'ar',
  slug: 'من-نحن',
  folder: null,
  path: '/%D9%85%D9%86-%D9%86%D8%AD%D9%86',
  title: 'من نحن',
  status: 'published',
  state: 'published',
  publishedAt: '2026-12-01T09:00:00Z',
  translationOfId: null,
  translatedTo: ['en'],
  isHome: false,
  url: 'https://acme.sa/%D9%85%D9%86-%D9%86%D8%AD%D9%86',
  updatedBy: { id: 'u1', name: 'سارة' },
  updatedAt: '2026-12-10T09:00:00Z',
  ...over,
});
const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});

describe('the site’s pages and posts', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.pages.list).mockReset();
    vi.mocked(api.cms.pages.list).mockResolvedValue(
      page([
        summary(),
        summary({
          id: 'p2',
          title: 'مسودة',
          slug: 'draft',
          state: 'draft',
          status: 'draft',
          publishedAt: null,
          translatedTo: [],
        }),
      ]),
    );
  });

  it('lists pages with their state, language and translations', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsPagesPage />);
    const row = (await screen.findByRole('rowheader', { name: /من نحن/ })).closest('tr')!;
    expect(within(row).getByText('منشورة')).toBeInTheDocument();
    expect(within(row).getByText('English')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: /في الموقع/ })).toHaveAttribute(
      'href',
      summary().url,
    );
    const draft = screen.getByRole('rowheader', { name: /مسودة/ }).closest('tr')!;
    expect(within(draft).queryByRole('link', { name: /في الموقع/ })).not.toBeInTheDocument();
    expect(api.cms.pages.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 20 }),
    );
  });

  it('asks the API for the state and language picked', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsPagesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'مجدولة' }));
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    await waitFor(() =>
      expect(api.cms.pages.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, limit: 20, state: 'scheduled', locale: 'en' }),
      ),
    );
  });

  it('deletes a page after asking, saying what leads to it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.pages.remove).mockResolvedValue(undefined);
    vi.mocked(api.cms.links.sources).mockResolvedValue(
      page([
        {
          kind: 'menu' as const,
          title: 'من نحن',
          locale: 'ar',
          place: 'footer' as const,
          id: null,
        },
      ]),
    );
    renderScreen(<CmsPagesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'حذف من نحن' }));
    expect(await screen.findByText(/رابط واحد يقود إليها/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /القائمة السفلية/ })).toHaveAttribute(
      'href',
      '/cms/menus?menu=footer&locale=ar',
    );
    expect(api.cms.links.sources).toHaveBeenCalledWith({ path: '/من-نحن', limit: 5 });
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، احذف' }));
    await waitFor(() => expect(api.cms.pages.remove).toHaveBeenCalledWith('p1'));
    expect(await screen.findByText('تم الحذف.')).toBeInTheDocument();
  });

  it('marks the home page, and copies a page then opens the copy', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.pages.list).mockResolvedValue(page([summary({ isHome: true })]));
    vi.mocked(api.cms.pages.duplicate).mockResolvedValue({ id: 'p9' } as CmsPage);
    renderScreen(<CmsPagesPage />);
    const row = (await screen.findByRole('rowheader', { name: /من نحن/ })).closest('tr')!;
    expect(within(row).getByText('الصفحة الرئيسية')).toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'انسخ «من نحن»' }));
    await waitFor(() => expect(api.cms.pages.duplicate).toHaveBeenCalledWith('p1'));
    expect(await screen.findByText('نُسخت الصفحة، ونسختها مسودة.')).toBeInTheDocument();
  });

  it('shows posts with their category and flag, and only what the person may do', async () => {
    const { api } = await import('@/api/client');
    const post: CmsPostSummary = {
      ...summary({ id: 'po1', title: 'إطلاق الموقع', slug: 'launch' }),
      category: { id: 'c1', name: 'الأخبار', slug: 'news' },
      tags: ['رؤية'],
      featured: true,
      cover: null,
      author: { id: 'u1', name: 'سارة' },
    };
    vi.mocked(api.cms.posts.list).mockResolvedValue(page([post]));
    renderScreen(<CmsPostsPage />, { permissions: ['cms-posts:view'] });
    const row = (await screen.findByRole('rowheader', { name: /إطلاق الموقع/ })).closest('tr')!;
    expect(within(row).getByText('الأخبار')).toBeInTheDocument();
    expect(within(row).getByText('مميزة')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'مقالة جديدة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument();
  });
});
