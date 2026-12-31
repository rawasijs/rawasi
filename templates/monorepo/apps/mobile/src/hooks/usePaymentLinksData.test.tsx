import type React from 'react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/services/api';
import { usePaymentLinksStore } from '@/store';
import {
  useNewPaymentLinkData,
  usePaymentLinkData,
  usePaymentLinksData,
} from './usePaymentLinksData';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useFocusEffect: (run: () => void) => {
    const { useEffect } = jest.requireActual<typeof React>('react');
    useEffect(run, [run]);
  },
}));
jest.mock('./useSession', () => ({ useCan: () => ({ can: () => true }) }));
const mockToast = jest.fn();
jest.mock('@/components/common', () => ({ useToast: () => mockToast }));
jest.mock('@/services/api', () => ({
  api: {
    paymentLinks: {
      ...{ list: jest.fn(), get: jest.fn(), create: jest.fn(), send: jest.fn() },
      ...{ check: jest.fn(), markPaid: jest.fn(), cancel: jest.fn() },
    },
  },
}));

const links = jest.mocked(api.paymentLinks);
const link = {
  ...{ id: 'l1', payerName: 'سارة', payerPhone: '+966551234567', payerEmail: null },
  ...{ description: 'دفعة أولى', amount: 150_000, status: 'pending', expired: false },
  ...{ url: 'https://app.test/pay/abc', refunds: [], refundable: 0 },
};
beforeEach(() => {
  jest.clearAllMocks();
});

describe('payment links on the phone', () => {
  it('keeps the search when another status is shown', async () => {
    links.list.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    const { result } = await renderHook(() => usePaymentLinksData());
    await act(() => result.current.search('سارة'));
    await act(() => result.current.showStatus('paid'));
    await waitFor(() =>
      expect(links.list).toHaveBeenLastCalledWith({
        ...{ page: 1, limit: 20, search: 'سارة', status: 'paid' },
      }),
    );
  });

  it('goes to its payer by WhatsApp, and only by what they left', async () => {
    links.get.mockResolvedValue(link as never);
    links.send.mockResolvedValue(undefined);
    const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { result } = await renderHook(() => usePaymentLinkData('l1'));
    await waitFor(() => expect(result.current.mayShare).toBe(true));
    expect([result.current.mayText, result.current.mayEmail]).toEqual([true, false]);
    await act(() => result.current.whatsapp());
    const url = decodeURIComponent(opened.mock.calls[0]![0]);
    expect(url).toContain('wa.me/966551234567');
    expect(url).toContain(link.url);
    await act(() => result.current.send('sms'));
    expect(links.send).toHaveBeenCalledWith('l1', { channels: ['sms'] });
  });

  it('asks the gateway, and writes down money that came another way', async () => {
    links.get.mockResolvedValue(link as never);
    links.check.mockResolvedValue(link as never);
    links.markPaid.mockResolvedValue({ ...link, status: 'paid', paidVia: 'manual' } as never);
    const { result } = await renderHook(() => usePaymentLinkData('l1'));
    await waitFor(() => expect(result.current.mayCheck).toBe(true));
    await act(() => result.current.check());
    expect(mockToast).toHaveBeenLastCalledWith('لا دفعة بعد عند البوابة.');
    await act(() => result.current.markPaid(' حوالة '));
    expect(links.markPaid).toHaveBeenCalledWith('l1', 'حوالة');
    expect(result.current.mayShare).toBe(false);
    expect(usePaymentLinksStore.getState().stale).toBe(true);
  });

  it('checks a new one before the API sees it, then opens it to be sent', async () => {
    links.create.mockResolvedValue(link as never);
    const { result } = await renderHook(() => useNewPaymentLinkData());
    await act(() => result.current.save());
    expect(result.current.errorOf('payerName')).toBeTruthy();
    expect(links.create).not.toHaveBeenCalled();
    await act(() => {
      result.current.set('payerName', 'سارة');
      result.current.set('description', 'دفعة أولى');
      result.current.set('amount', '1500');
    });
    await act(() => result.current.save());
    expect(links.create).toHaveBeenCalledWith(expect.objectContaining({ amount: 150_000 }));
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/payment-links/[id]',
      params: { id: 'l1' },
    });
  });
});
