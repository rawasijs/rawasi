import { HttpError } from '@rawasi/http';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsMenusPage } from './CmsMenusPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { cms: { menus: { list: vi.fn(), save: vi.fn() }, pages: { lookup: vi.fn() } } },
}));

describe('the site’s menus', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.menus.save).mockReset();
    vi.mocked(api.cms.menus.list).mockResolvedValue([
      {
        key: 'header',
        locale: 'ar',
        items: [{ label: 'الرئيسية', href: '/' }],
        updatedAt: '2026-12-01T09:00:00Z',
      },
      { key: 'header', locale: 'en', items: [], updatedAt: null },
      { key: 'footer', locale: 'ar', items: [], updatedAt: null },
      { key: 'footer', locale: 'en', items: [], updatedAt: null },
    ]);
  });

  it('adds a link under another and saves the menu', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.menus.save).mockResolvedValue({
      key: 'header',
      locale: 'ar',
      items: [],
      updatedAt: '2026-12-02T09:00:00Z',
    });
    renderScreen(<CmsMenusPage />);
    expect(await screen.findByDisplayValue('الرئيسية')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أضف رابطًا تحته' }));
    const child = screen.getAllByRole('group', { name: 'الرابط 1' })[1]!;
    await userEvent.type(within(child).getByLabelText('النص'), 'خدماتنا');
    await userEvent.clear(within(child).getByLabelText('الرابط'));
    await userEvent.type(within(child).getByLabelText('الرابط'), '/services');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ القائمة' }));
    await waitFor(() =>
      expect(api.cms.menus.save).toHaveBeenCalledWith('header', 'ar', [
        { label: 'الرئيسية', href: '/', children: [{ label: 'خدماتنا', href: '/services' }] },
      ]),
    );
  });

  it('switches to another menu, and shows a wrong link’s error under it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.menus.save).mockRejectedValue(
      new HttpError({
        status: 400,
        code: 'CMS_MENU_INVALID',
        message: 'x',
        errors: [{ code: 'CMS_MENU_INVALID', field: 'items.0.href', message: 'رابط غير صالح' }],
      }),
    );
    renderScreen(<CmsMenusPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'القائمة السفلية' }));
    expect(screen.getByText('القائمة فارغة.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أضف رابطًا' }));
    await userEvent.type(screen.getByLabelText('النص'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ القائمة' }));
    expect(await screen.findByText('رابط غير صالح')).toBeInTheDocument();
    expect(api.cms.menus.save).toHaveBeenCalledWith('footer', 'ar', [{ label: 'x', href: '/' }]);
  });
});
