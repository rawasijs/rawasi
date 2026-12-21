import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsPage, CmsSeoSettings } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsSeoPage } from './CmsSeoPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      seo: { get: vi.fn(), save: vi.fn(), health: vi.fn() },
      pages: { get: vi.fn(), update: vi.fn(), lookup: vi.fn() },
    },
    site: { details: vi.fn() },
  },
}));

const settings: CmsSeoSettings = {
  titlePattern: null,
  organizationType: 'Organization',
  hideSite: false,
  blockAi: false,
  indexNow: true,
  verification: {},
  analytics: {},
  business: { hours: [], geo: null, priceRange: null, city: null },
};

describe('the site in search', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.site.details).mockRejectedValue(new Error('offline'));
    vi.mocked(api.cms.seo.get).mockResolvedValue(settings);
    vi.mocked(api.cms.seo.save)
      .mockReset()
      .mockImplementation((s) => Promise.resolve(s));
    vi.mocked(api.cms.seo.health).mockResolvedValue({
      total: 2,
      score: 74,
      weak: 1,
      data: [
        {
          id: 'p1',
          kind: 'page',
          locale: 'ar',
          title: 'من نحن',
          path: '/من-نحن',
          score: 60,
          problems: [{ code: 'TITLE_SHORT', level: 'warn', count: 13 }],
        },
        {
          id: 'x1',
          kind: 'post',
          locale: 'ar',
          title: 'خبر',
          path: '/blog/x',
          score: 90,
          problems: [],
        },
      ],
    });
  });

  it('lists the weakest pages first, what each lacks, and where to fix it', async () => {
    renderScreen(<CmsSeoPage />, { path: '/cms/seo', at: '/cms/seo?tab=health' });
    expect(await screen.findByText('صفحة واحدة من 2 تحتاج تحسينًا')).toBeInTheDocument();
    expect(screen.getByText(/العنوان قصير \(13 حرفًا\)/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'حسّن من نحن' })).toHaveAttribute(
      'href',
      '/cms/seo?kind=page&id=p1',
    );
    expect(screen.getByRole('link', { name: 'حسّن خبر' })).toHaveAttribute(
      'href',
      '/cms/seo?kind=post&id=x1',
    );
  });

  it('saves what search engines and analytics are told', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsSeoPage />, { path: '/cms/seo' });
    await userEvent.click(await screen.findByRole('radio', { name: 'إعدادات الموقع' }));
    await userEvent.click(await screen.findByRole('switch', { name: /أخفِ الموقع كله/ }));
    await userEvent.type(screen.getByLabelText('Google Analytics 4'), 'G-AB12CD34EF');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ الإعدادات' }));
    await waitFor(() =>
      expect(api.cms.seo.save).toHaveBeenCalledWith({
        ...settings,
        hideSite: true,
        analytics: { ga4: 'G-AB12CD34EF' },
      }),
    );
  });

  it('opens one page, shows what it lacks, and saves what search is told of it', async () => {
    const { api } = await import('@/api/client');
    const page: CmsPage = {
      id: 'p1',
      locale: 'ar',
      slug: 'من-نحن',
      title: 'من نحن',
      summary: null,
      blocks: [],
      media: [],
      status: 'published',
      state: 'published',
      publishedAt: '2026-12-01T09:00:00Z',
      seoTitle: null,
      seoDescription: null,
      noindex: false,
      cover: null,
      translationOf: null,
      translations: [],
      translationOfId: null,
      translatedTo: [],
      version: 2,
      url: 'https://acme.sa/%D9%85%D9%86-%D9%86%D8%AD%D9%86',
      updatedBy: null,
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-01T09:00:00Z',
    };
    vi.mocked(api.cms.pages.get).mockResolvedValue(page);
    vi.mocked(api.cms.pages.update).mockResolvedValue({ ...page, version: 3 });
    renderScreen(<CmsSeoPage />, { path: '/cms/seo', at: '/cms/seo?kind=page&id=p1' });
    expect(await screen.findByText('https://acme.sa/من-نحن')).toBeInTheDocument();
    expect(screen.getByText(/بلا وصف/)).toBeInTheDocument();
    await userEvent.type(
      screen.getByLabelText('الوصف في نتائج البحث'),
      'من نحن وما نقدمه لعملائنا في الرياض',
    );
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.cms.pages.update).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({
          version: 2,
          seoDescription: 'من نحن وما نقدمه لعملائنا في الرياض',
        }),
      ),
    );
  });

  it('says when a business people visit is open, and where, from a map link', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.seo.get).mockResolvedValue({ ...settings, organizationType: 'Restaurant' });
    renderScreen(<CmsSeoPage />, { path: '/cms/seo', at: '/cms/seo?tab=settings' });
    await userEvent.click(await screen.findByRole('button', { name: 'أضف فترة' }));
    await userEvent.click(screen.getByRole('button', { name: 'جمعة' }));
    await userEvent.type(
      screen.getByLabelText('الموقع على الخريطة'),
      'https://www.google.com/maps/place/x/@24.7136,46.6753,15z',
    );
    expect(screen.getByText('محفوظ: 24.7136، 46.6753')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'احفظ الإعدادات' }));
    await waitFor(() => expect(api.cms.seo.save).toHaveBeenCalled());
    expect(vi.mocked(api.cms.seo.save).mock.calls[0]![0].business).toEqual({
      hours: [{ days: ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Fr'], opens: '09:00', closes: '22:00' }],
      geo: { lat: 24.7136, lng: 46.6753 },
      priceRange: null,
      city: null,
    });
  });
});
