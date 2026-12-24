import { HttpError } from '@rawasi/http';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsMedia } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsFilePage } from './CmsFilePage';
import { CmsMediaPage } from './CmsMediaPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      media: {
        ...{ list: vi.fn(), get: vi.fn(), uses: vi.fn() },
        ...{ upload: vi.fn(), update: vi.fn(), remove: vi.fn() },
      },
    },
  },
}));

const media = (over: Partial<CmsMedia> = {}): CmsMedia => ({
  id: 'm1',
  url: 'https://cdn.acme.sa/media/cms/2026/12/m1.png',
  name: 'واجهة.png',
  mime: 'image/png',
  alt: 'الواجهة',
  width: 1200,
  height: 630,
  poster: null,
  size: 245_760,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
  ...over,
});

describe('the media library', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.cms.media)) vi.mocked(f).mockReset();
    vi.mocked(api.cms.media.list).mockResolvedValue({
      data: [
        media(),
        media({
          id: 'm2',
          name: 'profile.pdf',
          mime: 'application/pdf',
          width: null,
          height: null,
          size: 900,
        }),
      ],
      meta: { total: 2, page: 1, limit: 24, totalPages: 1 },
    });
  });

  it('shows files with their size, and uploads the ones chosen', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.media.upload).mockResolvedValue(media());
    renderScreen(<CmsMediaPage />);
    expect(await screen.findByText('240 KB · 1200×630')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'افتح واجهة.png' })).toHaveAttribute(
      'href',
      '/cms/media/m1',
    );
    const file = new File(['abc'], 'شعار.png', { type: 'image/png' });
    await userEvent.upload(screen.getByLabelText('ارفع ملفات'), file);
    await waitFor(() =>
      expect(api.cms.media.upload).toHaveBeenCalledWith(file, { name: 'شعار.png' }),
    );
    expect(await screen.findByText('رُفع ملف واحد.')).toBeInTheDocument();
    expect(api.cms.media.list).toHaveBeenCalledWith({ page: 1, limit: 24 });
  });

  it('names what still shows a file, which keeps it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.media.get).mockResolvedValue(media());
    vi.mocked(api.cms.media.uses).mockResolvedValue({
      data: [
        { kind: 'look', title: null, locale: null, id: null },
        { kind: 'page', title: 'من نحن', locale: 'ar', id: 'p1' },
      ],
      meta: { total: 7, page: 1, limit: 5, totalPages: 2 },
    });
    renderScreen(<CmsFilePage />, { path: '/cms/media/:id', at: '/cms/media/m1' });
    const card = await screen.findByRole('region', { name: 'أين يظهر' });
    expect(await within(card).findByRole('link', { name: /من نحن/ })).toHaveAttribute(
      'href',
      '/cms/pages/p1',
    );
    expect(within(card).getByRole('link', { name: 'شعارات الموقع' })).toHaveAttribute(
      'href',
      '/cms/look?tab=logos',
    );
    await userEvent.click(screen.getByRole('button', { name: 'حذف' }));
    expect(
      await screen.findByText('يظهر في 7 أماكن، ولا يُحذف حتى تزيله منها:'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'نعم، احذف' })).not.toBeInTheDocument();
  });

  it('changes alt text, and says why a file in use stays', async () => {
    const { api } = await import('@/api/client');
    // Nowhere as this page asked; somewhere by the time it is deleted.
    vi.mocked(api.cms.media.uses).mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 5, totalPages: 0 },
    });
    vi.mocked(api.cms.media.update).mockResolvedValue(media({ alt: 'جديد' }));
    vi.mocked(api.cms.media.remove).mockRejectedValue(
      new HttpError({ status: 409, code: 'CMS_MEDIA_IN_USE', message: 'in use' }),
    );
    vi.mocked(api.cms.media.get).mockResolvedValue(media());
    renderScreen(<CmsFilePage />, { path: '/cms/media/:id', at: '/cms/media/m1' });
    const alt = await screen.findByLabelText('وصف الصورة');
    await userEvent.clear(alt);
    await userEvent.type(alt, 'جديد');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.cms.media.update).toHaveBeenCalledWith('m1', { name: 'واجهة.png', alt: 'جديد' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'حذف' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، احذف' }));
    expect(await screen.findByText(/الموقع يعرض هذا الملف/)).toBeInTheDocument();
  });
});
