import { describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '@/services/api';
import { useNotificationPreferences, useNotificationsData } from './useNotificationsData';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useFocusEffect: jest.fn(),
}));
jest.mock('@/services/api', () => ({
  api: {
    notifications: {
      list: jest.fn(),
      read: jest.fn(() => Promise.resolve({ count: 1 })),
      unread: jest.fn(() => Promise.resolve({ count: 0 })),
      preferences: jest.fn(),
      setPreference: jest.fn(),
    },
  },
}));

const invoiceId = '0d5f8a52-1c1e-4a5b-9d7e-6f1a2b3c4d5e';
const unread = {
  id: 'n1',
  templateKey: 'invoicing.issued',
  title: 'فاتورة جديدة',
  body: 'صدرت الفاتورة',
  link: `/invoicing/${invoiceId}`,
  readAt: null,
  createdAt: '2026-12-18T09:00:00.000Z',
};
const page = { data: [unread], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } };

describe('useNotificationsData', () => {
  it('lists mine; opening an unread one marks it read and goes where it points', async () => {
    jest.mocked(api.notifications.list).mockResolvedValue(page);
    const { result } = await renderHook(() => useNotificationsData());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    await act(() => result.current.open(unread as never));
    expect(api.notifications.read).toHaveBeenCalledWith(['n1']);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/invoicing/[id]',
      params: { id: invoiceId },
    });
  });

  it('asks for the unread only', async () => {
    jest.mocked(api.notifications.list).mockResolvedValue(page);
    const { result } = await renderHook(() => useNotificationsData());
    await act(() => result.current.showUnread(true));
    await waitFor(() =>
      expect(api.notifications.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, unread: true }),
    );
  });
});

describe('useNotificationPreferences', () => {
  it('turns one channel off and shows what the API kept', async () => {
    const pref = {
      key: 'billing.invoice-due',
      labelAr: 'فاتورة مستحقة',
      labelEn: 'Invoice due',
      channels: [{ channel: 'email', enabled: true }],
    };
    jest.mocked(api.notifications.preferences).mockResolvedValue([pref] as never);
    jest
      .mocked(api.notifications.setPreference)
      .mockResolvedValue([{ ...pref, channels: [{ channel: 'email', enabled: false }] }] as never);
    const { result } = await renderHook(() => useNotificationPreferences());
    await waitFor(() => expect(result.current.preferences).toHaveLength(1));
    await act(() => result.current.set('billing.invoice-due', 'email', false));
    expect(api.notifications.setPreference).toHaveBeenCalledWith({
      templateKey: 'billing.invoice-due',
      channel: 'email',
      enabled: false,
    });
    expect(result.current.preferences?.[0]?.channels[0]?.enabled).toBe(false);
  });
});
