import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// rawasi:feature accounts
import type { Me } from '@starter/api-types';
import { session } from '@/api/client';
// rawasi:end accounts
// rawasi:feature cms
import type { CmsSettings } from '@starter/api-types';
import { api } from '@/api/client';
// rawasi:end cms
import { renderScreen } from '@/test/render';
import { AppShell } from './AppShell';

const menu = () => within(screen.getByRole('navigation', { name: 'القائمة الرئيسية' }));

describe('AppShell', () => {
  beforeEach(() => {
    localStorage.clear();
    // Nothing answers: the menu and the bar show without the API.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
    // rawasi:feature accounts
    session.start({
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 900,
      refreshExpiresAt: '',
      user: {
        id: 'u1',
        name: 'سارة',
        permissions: [],
        isAdmin: true,
        organizations: [],
      } as unknown as Me,
    });
    // rawasi:end accounts
  });
  afterEach(() => {
    // rawasi:feature accounts
    session.end();
    // rawasi:end accounts
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('folds the menu to icons, every page still named, and remembers it', async () => {
    const { unmount } = renderScreen(<AppShell />);
    await userEvent.click(menu().getByRole('button', { name: 'صغّر القائمة' }));
    expect(menu().getByRole('link', { name: 'الرئيسية' })).toHaveTextContent('');
    unmount();
    renderScreen(<AppShell />);
    expect(menu().getByRole('button', { name: 'وسّع القائمة' })).toBeInTheDocument();
  });

  it('finds a page by name from the keyboard, and goes to it', async () => {
    renderScreen(<AppShell />, { path: '/somewhere' });
    await userEvent.keyboard('{Control>}[KeyK]{/Control}');
    const search = await screen.findByRole('combobox', { name: 'ابحث أو انتقل' });
    await userEvent.type(search, 'رييسيه');
    expect(screen.getByRole('status', { name: '' })).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, 'الرئيسيه');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('الرئيسية');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('combobox')).not.toBeInTheDocument());
  });

  it('changes the look', async () => {
    renderScreen(<AppShell />);
    await userEvent.click(screen.getByRole('button', { name: 'المظهر' }));
    await userEvent.click(screen.getByRole('radio', { name: 'ليلي' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    await userEvent.click(screen.getByRole('radio', { name: 'فاتح' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
  // rawasi:feature cms

  it('opens the group holding the current page, and counts what waits on a page’s link', async () => {
    vi.spyOn(api.cms.messages, 'list').mockResolvedValue({
      data: [],
      meta: { total: 3, page: 1, limit: 1, totalPages: 3 },
    });
    const { unmount } = renderScreen(<AppShell />, { path: '/cms/pages/:id', at: '/cms/pages/p1' });
    expect(menu().getByRole('link', { name: 'الصفحات' })).toHaveAttribute('aria-current', 'page');
    expect(await menu().findByRole('link', { name: /رسائل الموقع ?3/ })).toBeInTheDocument();
    await userEvent.click(menu().getByRole('button', { name: 'الموقع' }));
    expect(menu().queryByRole('link', { name: 'الصفحات' })).not.toBeInTheDocument();
    unmount();
  });

  it('opens the site from every page, for those who may see its settings', async () => {
    vi.spyOn(api.cms.settings, 'get').mockResolvedValue({
      siteUrl: 'https://acme.sa',
    } as CmsSettings);
    renderScreen(<AppShell />);
    expect(await screen.findByRole('link', { name: 'افتح الموقع' })).toHaveAttribute(
      'href',
      'https://acme.sa',
    );
  });

  it('shows a group with one page open to the person as that page', () => {
    renderScreen(<AppShell />, { permissions: ['cms-posts:view'] });
    expect(menu().getByRole('link', { name: 'المقالات' })).toBeInTheDocument();
    expect(menu().queryByRole('button', { name: 'الموقع' })).not.toBeInTheDocument();
  });
  // rawasi:end cms
  // rawasi:feature accounts

  it('keeps «الإعدادات» the current page inside a setting the menu has no link of its own to', () => {
    renderScreen(<AppShell />, { path: '/platform/roles/:id', at: '/platform/roles/r1' });
    expect(menu().getByRole('link', { name: 'الإعدادات' })).toHaveAttribute('aria-current', 'page');
  });

  it('signs out', async () => {
    renderScreen(<AppShell />);
    await userEvent.click(menu().getByRole('button', { name: 'تسجيل الخروج' }));
    expect(session.get().status).toBe('signed-out');
  });
  // rawasi:end accounts
});
