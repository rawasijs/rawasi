import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InAppNotification, NotificationDelivery, Page } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { DeliveriesPage } from './DeliveriesPage';
import { NotificationBell } from './NotificationBell';
import { NotificationsPage } from './NotificationsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    notifications: {
      list: vi.fn(),
      unread: vi.fn(),
      read: vi.fn(),
      preferences: vi.fn(),
      setPreference: vi.fn(),
      deliveries: vi.fn(),
    },
  },
}));

const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
const due: InAppNotification = {
  id: 'n1',
  templateKey: 'billing.invoice-due',
  title: 'فاتورة اشتراك Acme بانتظار الدفع',
  body: 'المبلغ 149 ر.س.',
  link: '/subscription',
  readAt: null,
  createdAt: '2026-12-18T09:00:00Z',
};
const preference = {
  key: 'billing.invoice-due',
  labelAr: 'فاتورة اشتراك بانتظار الدفع',
  labelEn: 'A subscription invoice is due',
  channels: [
    { channel: 'email' as const, enabled: true },
    { channel: 'in_app' as const, enabled: true },
  ],
};

describe('NotificationsPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.notifications.list).mockResolvedValue(page([due]));
    vi.mocked(api.notifications.preferences).mockResolvedValue([preference]);
    vi.mocked(api.notifications.read).mockResolvedValue({ count: 1 });
  });

  it('opens a notification where it points, marking it read', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<NotificationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /فاتورة اشتراك Acme/ }));
    await waitFor(() => expect(api.notifications.read).toHaveBeenCalledWith(['n1']));
  });

  it('marks every one read, and asks for the unread only', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<NotificationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'علّم الكل مقروءًا' }));
    await waitFor(() => expect(api.notifications.read).toHaveBeenCalledWith());
    await userEvent.click(screen.getByRole('button', { name: 'غير المقروءة' }));
    await waitFor(() =>
      expect(api.notifications.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ unread: true }),
      ),
    );
  });

  it('turns one notification off on one channel', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.notifications.setPreference).mockResolvedValue([preference]);
    renderScreen(<NotificationsPage />);
    const group = await screen.findByRole('group', { name: 'فاتورة اشتراك بانتظار الدفع' });
    await userEvent.click(within(group).getByRole('checkbox', { name: 'داخل التطبيق' }));
    await waitFor(() =>
      expect(api.notifications.setPreference).toHaveBeenCalledWith({
        templateKey: 'billing.invoice-due',
        channel: 'in_app',
        enabled: false,
      }),
    );
  });
});

describe('NotificationBell', () => {
  it('says how many are unread', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.notifications.unread).mockResolvedValue({ count: 3 });
    renderScreen(<NotificationBell />);
    expect(await screen.findByRole('link', { name: 'الإشعارات: 3 غير مقروء' })).toBeInTheDocument();
  });
});

describe('DeliveriesPage', () => {
  it('shows each attempt with its masked address, and filters by status', async () => {
    const { api } = await import('@/api/client');
    const failed: NotificationDelivery = {
      id: 'd1',
      channel: 'sms',
      templateKey: 'auth.reset-code',
      recipient: '+9665******67',
      provider: 'unifonic',
      status: 'failed',
      reason: 'invalid_number',
      subjectType: null,
      subjectId: null,
      segments: 2,
      at: '2026-12-18T09:00:00Z',
    };
    vi.mocked(api.notifications.deliveries).mockResolvedValue(page([failed]));
    renderScreen(<DeliveriesPage />);
    const row = (await screen.findByRole('rowheader', { name: 'auth.reset-code' })).closest('tr')!;
    expect(within(row).getByText('+9665******67')).toBeInTheDocument();
    expect(within(row).getByText('فشلت')).toBeInTheDocument();
    // What the SMS cost: two messages.
    expect(within(row).getByText('رسالتان')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'فشلت' }));
    await waitFor(() =>
      expect(api.notifications.deliveries).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'failed' }),
      ),
    );
  });
});
