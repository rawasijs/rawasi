import { HttpError } from '@rawasi/http';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LinkTarget } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsMenusPage } from './CmsMenusPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    site: { details: vi.fn(() => new Promise(() => undefined)) },
    cms: {
      sections: vi.fn(() => Promise.resolve({ sections: [], siteUrl: 'https://acme.sa' })),
      menus: { list: vi.fn(), save: vi.fn() },
      links: { list: vi.fn(), target: vi.fn() },
    },
  },
}));

const target = (path: string, title: string, more: Partial<LinkTarget> = {}): LinkTarget => ({
  path,
  title,
  kind: 'page',
  state: 'open',
  locale: 'ar',
  id: path,
  ...more,
});
const HOME = target('/', 'الصفحة الرئيسية', { kind: 'own' });
const link = (n: number) => screen.getAllByRole('group', { name: `الرابط ${n}` });

describe('the site’s menus', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.menus.save).mockReset();
    vi.mocked(api.cms.links.target).mockReset();
    vi.mocked(api.cms.links.list).mockResolvedValue({
      data: [target('/خدماتنا', 'خدماتنا'), target('/عروض', 'عروض الصيف', { state: 'draft' })],
      meta: { total: 2, page: 1, limit: 15, totalPages: 1 },
    });
    vi.mocked(api.cms.menus.list).mockResolvedValue([
      {
        key: 'header',
        locale: 'ar',
        items: [{ label: 'الرئيسية', href: '/' }],
        links: [HOME],
        updatedAt: '2026-12-01T09:00:00Z',
      },
      { key: 'header', locale: 'en', items: [], links: [], updatedAt: null },
      { key: 'footer', locale: 'ar', items: [], links: [], updatedAt: null },
      { key: 'footer', locale: 'en', items: [], links: [], updatedAt: null },
    ]);
  });

  it('adds a page under another link by its name, and saves the menu', async () => {
    const { api } = await import('@/api/client');
    // The database gives a link's keys back in an order of its own.
    vi.mocked(api.cms.menus.save).mockResolvedValue({
      key: 'header',
      locale: 'ar',
      items: [{ href: '/', label: 'الرئيسية', children: [{ href: '/خدماتنا', label: 'خدماتنا' }] }],
      links: [HOME, target('/خدماتنا', 'خدماتنا')],
      updatedAt: '2026-12-02T09:00:00Z',
    });
    renderScreen(<CmsMenusPage />);
    expect(await screen.findByDisplayValue('الرئيسية')).toBeInTheDocument();
    // What it opens is known with the menu, and said by its name.
    expect(screen.getByRole('button', { name: /^الرابط الصفحة الرئيسية/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أضف رابطًا تحته' }));
    const list = await screen.findByRole('listbox', { name: 'في الموقع' });
    expect(within(list).getByText('مسودة')).toBeInTheDocument();
    await userEvent.click(await within(list).findByRole('option', { name: /خدماتنا/ }));
    expect(screen.getByDisplayValue('خدماتنا')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.cms.menus.save).toHaveBeenCalledWith('header', 'ar', [
        { label: 'الرئيسية', href: '/', children: [{ label: 'خدماتنا', href: '/خدماتنا' }] },
      ]),
    );
    expect(api.cms.links.target).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText(/تغييرات لم تُحفظ/)).toBeNull());
  });

  it('keeps what was typed in one menu while another is open, and saves both', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.menus.save).mockImplementation((key, locale, items) =>
      Promise.resolve({ key, locale, items, links: [], updatedAt: '2026-12-02T09:00:00Z' }),
    );
    renderScreen(<CmsMenusPage />);
    await userEvent.type(await screen.findByDisplayValue('الرئيسية'), ' الآن');
    await userEvent.click(screen.getByRole('button', { name: 'القائمة السفلية' }));
    expect(screen.getByText(/القائمة فارغة/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أضف رابطًا' }));
    await userEvent.click(await screen.findByRole('radio', { name: 'واتساب' }));
    await userEvent.click(screen.getByRole('button', { name: 'استخدم هذا الرابط' }));
    expect(screen.getByDisplayValue('راسلنا على واتساب')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'القائمة العلوية' }));
    expect(screen.getByDisplayValue('الرئيسية الآن')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() => expect(api.cms.menus.save).toHaveBeenCalledTimes(2));
    expect(api.cms.menus.save).toHaveBeenCalledWith('header', 'ar', [
      { label: 'الرئيسية الآن', href: '/' },
    ]);
    expect(api.cms.menus.save).toHaveBeenCalledWith('footer', 'ar', [
      { label: 'راسلنا على واتساب', href: '/whatsapp' },
    ]);
  });

  it('opens the menu whose link was refused, and says why under it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.menus.save).mockRejectedValue(
      new HttpError({
        status: 400,
        code: 'CMS_MENU_INVALID',
        message: 'x',
        errors: [{ code: 'CMS_MENU_INVALID', field: 'items.0.label', message: 'اكتب النص' }],
      }),
    );
    renderScreen(<CmsMenusPage />, { path: '/cms/menus', at: '/cms/menus?menu=footer' });
    await userEvent.click(await screen.findByRole('button', { name: 'أضف رابطًا' }));
    await userEvent.click(await screen.findByRole('radio', { name: 'رابط آخر' }));
    await userEvent.type(screen.getByLabelText('الرابط'), 'example.com/offer');
    await userEvent.click(screen.getByRole('button', { name: 'استخدم هذا الرابط' }));
    // With no name of its own, its words are asked for at once.
    expect(within(link(1)[0]!).getByLabelText('النص')).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'القائمة العلوية' }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    expect(await screen.findByText('اكتب النص')).toBeInTheDocument();
    expect(within(link(1)[0]!).getByLabelText('النص')).toBeInvalid();
    expect(api.cms.menus.save).toHaveBeenCalledWith('footer', 'ar', [
      { label: '', href: 'https://example.com/offer' },
    ]);
  });
});
