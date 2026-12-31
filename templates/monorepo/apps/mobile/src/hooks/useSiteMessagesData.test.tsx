import type React from 'react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/services/api';
import { useSiteMessageData, useSiteMessagesData } from './useSiteMessagesData';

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
// The phone's alert, answered yes.
jest.mock('@/utils/confirm', () => ({ confirmThen: (_q: unknown, yes: () => void) => yes() }));
jest.mock('@/services/api', () => ({
  api: {
    cms: { messages: { list: jest.fn(), get: jest.fn(), update: jest.fn(), remove: jest.fn() } },
  },
}));

const messages = jest.mocked(api.cms.messages);
const message = {
  ...{ id: 'm1', name: 'نورة', email: null, mobile: '+966551234567', subject: 'سؤال' },
  ...{ body: 'متى تفتحون؟', answers: [], readAt: null },
};
beforeEach(() => {
  jest.clearAllMocks();
});

describe('the site’s messages on the phone', () => {
  it('shows the new ones alone', async () => {
    messages.list.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    const { result } = await renderHook(() => useSiteMessagesData());
    await act(() => result.current.showStatus('new'));
    await waitFor(() =>
      expect(messages.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, status: 'new' }),
    );
  });

  it('is read once it is opened, and may be marked new again', async () => {
    messages.get.mockResolvedValue(message as never);
    messages.update
      .mockResolvedValueOnce({ ...message, readAt: '2026-12-30T10:00:00Z' } as never)
      .mockResolvedValueOnce(message as never);
    const { result } = await renderHook(() => useSiteMessageData('m1'));
    await waitFor(() => expect(result.current.message?.readAt).toBeTruthy());
    expect(messages.update).toHaveBeenCalledWith('m1', { read: true });
    await act(() => result.current.toggleRead());
    expect(messages.update).toHaveBeenLastCalledWith('m1', { read: false });
    await waitFor(() => expect(result.current.unread).toBe(true));
    // It stays new: opening read it once.
    expect(messages.update).toHaveBeenCalledTimes(2);
  });

  it('is answered by what its sender left, and deleted', async () => {
    messages.get.mockResolvedValue({ ...message, readAt: '2026-12-30T10:00:00Z' } as never);
    messages.remove.mockResolvedValue(undefined);
    const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { result } = await renderHook(() => useSiteMessageData('m1'));
    await waitFor(() => expect(result.current.message).toBeTruthy());
    expect(result.current.answer.email).toBeNull();
    await act(() => result.current.answer.whatsapp!());
    expect(opened).toHaveBeenCalledWith('https://wa.me/966551234567');
    await act(() => result.current.remove());
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(messages.remove).toHaveBeenCalledWith('m1');
  });
});
