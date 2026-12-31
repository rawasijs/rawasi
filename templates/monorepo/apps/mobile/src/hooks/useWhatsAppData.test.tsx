import type React from 'react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { api } from '@/services/api';
import { useConversationData, useConversationsData } from './useWhatsAppData';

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
    whatsapp: {
      ...{ conversations: jest.fn(), conversation: jest.fn() },
      ...{ messages: jest.fn(), send: jest.fn() },
    },
  },
}));

const whatsapp = jest.mocked(api.whatsapp);
const contact = '966551234567';
const conversation = { contact, contactName: 'نورة', canReply: true, unanswered: 1 };
const meta = { total: 1, page: 1, limit: 50, totalPages: 1 };
beforeEach(() => {
  jest.clearAllMocks();
  whatsapp.conversation.mockResolvedValue(conversation as never);
  whatsapp.messages.mockResolvedValue({
    data: [{ id: 'w1', direction: 'in', type: 'text', text: 'السلام عليكم' }],
    meta,
  } as never);
});

describe('WhatsApp on the phone', () => {
  it('finds a conversation by the customer', async () => {
    whatsapp.conversations.mockResolvedValue({ data: [], meta });
    const { result } = await renderHook(() => useConversationsData());
    await act(() => result.current.search('نورة'));
    await waitFor(() =>
      expect(whatsapp.conversations).toHaveBeenLastCalledWith({
        ...{ page: 1, limit: 20, search: 'نورة' },
      }),
    );
  });

  it('answers a customer, and keeps what was typed when it does not go', async () => {
    const { result } = await renderHook(() => useConversationData(contact));
    await waitFor(() => expect(result.current.mayReply).toBe(true));
    expect(result.current.title).toBe('نورة');
    await act(() => result.current.setText(' أهلًا '));
    whatsapp.send.mockRejectedValueOnce(new Error('down'));
    await act(() => result.current.send());
    expect(result.current.failure).toBeTruthy();
    expect(result.current.text).toBe(' أهلًا ');
    whatsapp.send.mockResolvedValueOnce({ messageId: 'w2' });
    await act(() => result.current.send());
    expect(whatsapp.send).toHaveBeenLastCalledWith(contact, { text: 'أهلًا' });
    expect(result.current.text).toBe('');
    // The conversation is read again, with what was sent.
    expect(whatsapp.messages).toHaveBeenCalledTimes(2);
  });

  it('says so when the 24 hours are over', async () => {
    whatsapp.conversation.mockResolvedValue({ ...conversation, canReply: false } as never);
    const { result } = await renderHook(() => useConversationData(contact));
    await waitFor(() => expect(result.current.conversation).toBeTruthy());
    expect(result.current.mayReply).toBe(false);
  });
});
