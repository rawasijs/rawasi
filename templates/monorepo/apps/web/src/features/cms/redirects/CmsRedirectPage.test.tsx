import { HttpError } from '@rawasi/http';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsRedirect } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsRedirectPage } from './CmsRedirectPage';
import { CmsRedirectsPage } from './CmsRedirectsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { cms: { redirects: { list: vi.fn(), get: vi.fn(), create: vi.fn(), remove: vi.fn() } } },
}));

const redirect: CmsRedirect = {
  id: 'r1',
  fromPath: '/about-us.html',
  toPath: '/من-نحن',
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

describe('the site’s redirects', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.redirects.list).mockResolvedValue({
      data: [redirect],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
  });

  it('are listed with where each leads', async () => {
    renderScreen(<CmsRedirectsPage />, { path: '/cms/redirects' });
    expect(await screen.findByRole('link', { name: '/about-us.html' })).toHaveAttribute(
      'href',
      '/cms/redirects/r1',
    );
    expect(screen.getByText('/من-نحن')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'الإعدادات' })).toHaveAttribute('href', '/settings');
  });

  it('say when an address has one already, under its field', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.redirects.create).mockRejectedValue(
      new HttpError({
        status: 409,
        code: 'CMS_REDIRECT_TAKEN',
        message: 'taken',
        errors: [{ code: 'CMS_REDIRECT_TAKEN', field: 'fromPath', message: 'taken' }],
      }),
    );
    renderScreen(<CmsRedirectPage />, { path: '/cms/redirects/new' });
    await userEvent.type(screen.getByLabelText('من'), '/about-us.html');
    await userEvent.type(screen.getByLabelText('إلى'), '/about');
    await userEvent.click(screen.getByRole('button', { name: 'أضف التحويل' }));
    await waitFor(() => expect(screen.getByLabelText('من')).toBeInvalid());
    expect(api.cms.redirects.create).toHaveBeenCalledWith({
      fromPath: '/about-us.html',
      toPath: '/about',
    });
  });
});
