import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import type { WhatsAppConversation, WhatsAppMessage } from '@starter/api-types';
import { api } from '@/services/api';
import {
  conversationsChanged,
  PAGE_SIZE,
  useConversationsStore,
  type ConversationsFilters,
} from '@/store';
import { errorMessage } from '@/utils/errors';
import { usePagedList } from './usePagedList';
import { useCan } from './useSession';

/** New messages arrive by Meta's webhook: an open conversation looks again this often. */
const REFRESH_MS = 15_000;
/** The latest messages of a conversation; what is older is read on the web. */
const SHOWN = 50;

const fetchPage = ({ search }: ConversationsFilters, page: number) =>
  api.whatsapp.conversations({ page, limit: PAGE_SIZE, ...(search ? { search } : {}) });

/** The conversations with customers, the last to speak first. */
export function useConversationsData() {
  const list = usePagedList(useConversationsStore, fetchPage);
  const { refresh } = list;
  // Customers write at any time: seen again, the list is read again.
  useFocusEffect(
    useCallback(() => {
      if (useConversationsStore.getState().status === 'ready') void refresh();
      // `refresh` is made anew at each render; the list is read when the screen is seen.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );
  return {
    ...list,
    search: (search: string) => list.setFilters({ search }),
    open: (contact: string) =>
      router.push({ pathname: '/whatsapp/[contact]', params: { contact } }),
  };
}

/** One conversation: its latest messages, and answering within 24 hours of the customer's last. */
export function useConversationData(contact: string) {
  const { can } = useCan();
  const [conversation, setConversation] = useState<WhatsAppConversation | null>(null);
  const [messages, setMessages] = useState<WhatsAppMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [about, page] = await Promise.all([
        api.whatsapp.conversation(contact),
        api.whatsapp.messages(contact, { limit: SHOWN }),
      ]);
      setConversation(about);
      setMessages(page.data);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [contact]);
  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => void load(), REFRESH_MS);
      return () => clearInterval(timer);
    }, [load]),
  );

  const send = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await api.whatsapp.send(contact, { text: text.trim() });
      setText('');
      conversationsChanged();
      await load();
    } catch (e) {
      // What was typed stays, to send again.
      setFailure(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return {
    conversation,
    /** The newest first. */
    messages,
    /** Shown only while there is nothing else to show: a look that failed is tried again by itself. */
    error: messages ? null : error,
    failure,
    retry: load,
    title: conversation?.contactName || contact,
    mayWrite: can('whatsapp:send'),
    mayReply: conversation?.canReply === true,
    text,
    setText,
    busy,
    send,
  };
}
