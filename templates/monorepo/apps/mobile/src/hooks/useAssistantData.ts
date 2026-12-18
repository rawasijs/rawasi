import { useEffect, useState } from 'react';
import type { AssistantMessage, AssistantProposal, AssistantStatus } from '@starter/api-types';
import { useTranslation } from 'react-i18next';
import { api } from '@/services/api';
import { errorMessage } from '@/utils/errors';

/**
 * The assistant, one conversation at a time: ask, read the answer, and say Yes or No to the change
 * it proposes (it runs only on Yes, as the person).
 */
export function useAssistantData() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [proposal, setProposal] = useState<AssistantProposal | null>(null);
  const [busy, setBusy] = useState<'ask' | 'decide' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api.assistant
      .status()
      .then(setStatus)
      .catch((e: unknown) => setError(errorMessage(e)));
  }, []);

  const said = (role: AssistantMessage['role'], text: string): AssistantMessage => ({
    id: `${role}-${messages.length}-${text.length}`,
    role,
    text,
    createdAt: '',
  });

  return {
    status,
    messages,
    proposal,
    busy,
    error,
    notice,
    ask: async (text: string) => {
      const words = text.trim();
      if (!words) return;
      setBusy('ask');
      setError(null);
      setNotice(null);
      setMessages((m) => [...m, said('user', words)]);
      try {
        const reply = await api.assistant.ask(words, conversationId ?? undefined);
        setConversationId(reply.conversationId);
        setProposal(reply.proposal);
        setMessages((m) => [
          ...m,
          said('assistant', reply.refused ? t('assistant.refused') : reply.text),
        ]);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setBusy(null);
      }
    },
    decide: async (yes: boolean) => {
      if (!conversationId || !proposal) return;
      setBusy('decide');
      setError(null);
      try {
        if (yes) {
          const r = await api.assistant.confirm(conversationId, proposal.id);
          setNotice(r.ok ? t('assistant.done') : t('assistant.failed', { status: r.status }));
        } else {
          await api.assistant.dismiss(conversationId);
          setNotice(t('assistant.declined'));
        }
        setProposal(null);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setBusy(null);
      }
    },
    restart: () => {
      setConversationId(null);
      setMessages([]);
      setProposal(null);
      setNotice(null);
    },
  };
}
