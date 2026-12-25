import { PermissionsProvider } from '@rawasi/react-hooks';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@starter/api-types';
import { session } from '@/api/client';
import { ToastProvider } from '@/components/Toast';
import { reloadOnce } from '@/lib/loadPage';
import type * as LoadPage from '@/lib/loadPage';
import { router } from './router';

vi.mock('@/lib/loadPage', async (original) => ({
  ...(await original<typeof LoadPage>()),
  reloadOnce: vi.fn(),
}));
// A page that breaks as it is drawn, and two whose files are gone.
vi.mock('@/features/settings/SettingsPage', () => ({
  SettingsPage: () => {
    throw new Error('broken');
  },
}));
vi.mock('@/features/account/AccountPage', () => Promise.reject(new TypeError('gone')));
vi.mock('@/features/auth/ForgotPasswordPage', () => Promise.reject(new TypeError('gone')));

const menu = () => screen.queryByRole('navigation', { name: 'القائمة الرئيسية' });

async function open(path: string) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PermissionsProvider permissions={[]} isAdmin>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </PermissionsProvider>
    </QueryClientProvider>,
  );
  await act(() => router.navigate(path));
}

describe('a page that cannot be shown', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(reloadOnce).mockReset().mockResolvedValue(false);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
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
  });
  afterEach(() => {
    session.end();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('says so in its place, the menu still beside it, and goes when another is opened', async () => {
    await open('/settings');
    expect(await screen.findByRole('heading', { name: 'حدث خطأ في هذه الصفحة' })).toBeVisible();
    expect(menu()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'أعد تحميل الصفحة' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'إلى الرئيسية' })).toHaveAttribute('href', '/');
    // Loading it again by itself is for a file that did not arrive.
    expect(reloadOnce).not.toHaveBeenCalled();
    await act(() => router.navigate('/no-such-page'));
    expect(await screen.findByRole('heading', { name: 'الصفحة غير موجودة' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('loads the app again when its file did not arrive, saying nothing meanwhile', async () => {
    vi.mocked(reloadOnce).mockResolvedValue(true);
    await open('/account');
    await waitFor(() => expect(reloadOnce).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(menu()).toBeInTheDocument();
  });

  it('says it did not open when loading again did not help', async () => {
    await open('/account');
    expect(await screen.findByRole('heading', { name: 'لم تُفتح الصفحة' })).toBeInTheDocument();
    expect(menu()).toBeInTheDocument();
  });

  it('covers the pages outside the frame too', async () => {
    await open('/forgot-password');
    expect(await screen.findByRole('heading', { name: 'لم تُفتح الصفحة' })).toBeInTheDocument();
    expect(menu()).not.toBeInTheDocument();
  });
});
