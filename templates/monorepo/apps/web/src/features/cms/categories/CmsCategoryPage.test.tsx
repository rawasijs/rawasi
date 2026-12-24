import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsCategory } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsCategoriesPage } from './CmsCategoriesPage';
import { CmsCategoryPage } from './CmsCategoryPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      categories: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        remove: vi.fn(),
      },
    },
  },
}));

const news: CmsCategory = {
  id: 'c1',
  locale: 'ar',
  slug: 'الأخبار',
  name: 'الأخبار',
  description: null,
  postsCount: 3,
  url: 'https://acme.sa/blog/category/news',
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};
const PATHS = ['/cms/categories/new', '/cms/categories/:id'];

describe('the blog’s categories', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.cms.categories)) vi.mocked(f).mockReset();
    vi.mocked(api.cms.categories.list).mockResolvedValue({
      data: [news, { ...news, id: 'c2', name: 'فارغ', slug: 'فارغ', postsCount: 0 }],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(api.cms.categories.get).mockResolvedValue(news);
  });

  it('are listed with their posts; only an empty one is deleted', async () => {
    renderScreen(<CmsCategoriesPage />);
    const row = (await screen.findByRole('rowheader', { name: /الأخبار/ })).closest('tr')!;
    expect(within(row).getByText('3 مقالات')).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حذف فارغ' })).toBeInTheDocument();
  });

  it('are added in a language, the address made from the name when it is left empty', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.categories.create).mockResolvedValue({ ...news, locale: 'en' });
    renderScreen(<CmsCategoryPage />, { path: PATHS });
    await userEvent.type(screen.getByLabelText('الاسم'), 'News');
    await userEvent.selectOptions(screen.getByLabelText('اللغة'), 'en');
    await userEvent.click(screen.getByRole('button', { name: 'أضف التصنيف' }));
    await waitFor(() =>
      expect(api.cms.categories.create).toHaveBeenCalledWith({
        name: 'News',
        description: null,
        locale: 'en',
      }),
    );
  });

  it('keep their language once saved, and lead to their posts', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.categories.update).mockResolvedValue({ ...news, name: 'أخبارنا' });
    renderScreen(<CmsCategoryPage />, { path: PATHS, at: '/cms/categories/c1' });
    const name = await screen.findByLabelText('الاسم');
    expect(screen.queryByLabelText('اللغة')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'مقالات هذا التصنيف' })).toHaveAttribute(
      'href',
      '/cms/posts?categoryId=c1',
    );
    await userEvent.clear(name);
    await userEvent.type(name, 'أخبارنا');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.cms.categories.update).toHaveBeenCalledWith('c1', {
        name: 'أخبارنا',
        slug: 'الأخبار',
        description: null,
      }),
    );
  });
});
