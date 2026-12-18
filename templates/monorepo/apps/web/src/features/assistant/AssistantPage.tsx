import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { AssistantMessage, AssistantProposal } from '@starter/api-types';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Textarea } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';

/**
 * The assistant: ask in your words; it reads through the API as you and answers. A change it
 * wants waits here, with its exact inputs, for your Yes. Conversations on the side, the open one
 * in the address (`?c=`).
 */
export function AssistantPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const open = params.get('c') ?? undefined;
  const status = useQuery({
    queryKey: [...keys.assistant, 'status'],
    queryFn: api.assistant.status,
  });
  const choose = (id?: string) => setParams(id ? { c: id } : {}, { replace: true });

  return (
    <>
      <PageHeader
        title={t('assistant.title')}
        subtitle={t('assistant.subtitle')}
        actions={
          <Button variant="secondary" icon="plus" onClick={() => choose()}>
            {t('assistant.new')}
          </Button>
        }
      />
      {status.isPending ? (
        <Skeleton rows={4} />
      ) : status.isError ? (
        <ErrorState error={status.error} onRetry={() => void status.refetch()} />
      ) : !status.data.enabled ? (
        <Card>
          <EmptyState>{t('assistant.off')}</EmptyState>
        </Card>
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <Conversations open={open} onOpen={choose} />
          <Chat key={open ?? 'new'} conversationId={open} onStarted={choose} />
        </div>
      )}
    </>
  );
}

function Conversations({ open, onOpen }: { open?: string; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.assistant, 'conversations'],
    queryFn: () => api.assistant.conversations({ limit: 20 }),
  });
  return (
    <Card
      as="aside"
      className="min-w-0 flex-[1_1_220px] overflow-hidden"
      aria-label={t('assistant.conversations')}
    >
      <CardHeader title={t('assistant.conversations')} />
      {q.isPending ? (
        <Skeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <p className="px-4 pb-4 text-faint">{t('assistant.noConversations')}</p>
      ) : (
        <ul className="flex flex-col pb-2">
          {q.data.data.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                aria-current={c.id === open ? 'page' : undefined}
                onClick={() => onOpen(c.id)}
                className={`flex w-full flex-col px-4 py-2 text-start hover:bg-sunken ${c.id === open ? 'bg-brand-soft' : ''}`}
              >
                <span className="truncate font-semibold">{c.title}</span>
                <span className="text-[12.5px] text-faint">{ago(c.updatedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Chat({
  conversationId,
  onStarted,
}: {
  conversationId?: string;
  onStarted: (id: string) => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [text, setText] = useState('');
  const [said, setSaid] = useState<AssistantMessage[]>([]);
  const [proposal, setProposal] = useState<AssistantProposal | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const q = useQuery({
    queryKey: [...keys.assistant, 'conversation', conversationId],
    queryFn: () => api.assistant.conversation(conversationId!),
    enabled: Boolean(conversationId),
  });
  const messages = [...(q.data?.messages ?? []), ...said];
  const waiting = proposal ?? q.data?.proposal ?? null;
  /** The question, shown at once while the answer comes. */
  const line = (words: string): AssistantMessage => ({
    id: `asked-${messages.length}`,
    role: 'user',
    text: words,
    createdAt: '',
  });

  const ask = useMutation({
    mutationFn: (words: string) => api.assistant.ask(words, conversationId),
    onMutate: (words) => {
      setSaid((s) => [...s, line(words)]);
      setText('');
      setNotice(null);
    },
    onSuccess: async (reply) => {
      if (reply.refused) setNotice(t('assistant.refused'));
      setProposal(reply.proposal);
      void client.invalidateQueries({ queryKey: [...keys.assistant, 'conversations'] });
      void client.invalidateQueries({ queryKey: [...keys.assistant, 'status'] });
      if (!conversationId) {
        onStarted(reply.conversationId);
        return;
      }
      // The conversation as kept, in place of what was shown while waiting.
      await client.refetchQueries({
        queryKey: [...keys.assistant, 'conversation', conversationId],
      });
      setSaid([]);
    },
    onError: () => setSaid([]),
  });
  const decide = useMutation({
    mutationFn: async (yes: boolean) => {
      if (!conversationId || !waiting) return null;
      if (!yes) {
        await api.assistant.dismiss(conversationId);
        return null;
      }
      return api.assistant.confirm(conversationId, waiting.id);
    },
    onSuccess: (result) => {
      setProposal(null);
      setNotice(
        result === null
          ? t('assistant.declined')
          : result.ok
            ? t('assistant.done')
            : t('assistant.failed', { status: result.status }),
      );
      // What changed shows everywhere it is listed.
      void client.invalidateQueries();
    },
  });

  return (
    <Card
      className="flex min-w-0 flex-[3_1_420px] flex-col gap-3 p-4"
      aria-label={t('assistant.title')}
    >
      {conversationId && q.isPending ? (
        <Skeleton rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : messages.length === 0 ? (
        <EmptyState>{t('assistant.empty')}</EmptyState>
      ) : (
        <ol className="flex flex-col gap-2.5" aria-live="polite">
          {messages.map((m) => (
            <li
              key={m.id}
              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 whitespace-pre-wrap ${m.role === 'user' ? 'ms-auto bg-brand-soft' : 'me-auto bg-sunken'}`}
            >
              <span className="sr-only">{t(`assistant.roles.${m.role}`)}: </span>
              {m.text}
            </li>
          ))}
          {ask.isPending && (
            <li className="me-auto rounded-xl bg-sunken px-3.5 py-2.5 text-faint">
              {t('assistant.thinking')}
            </li>
          )}
        </ol>
      )}
      {waiting && (
        <section
          aria-labelledby="assistant-proposal"
          className="flex flex-col gap-2 rounded-xl border border-amber bg-amber-soft p-3.5"
        >
          <h2 id="assistant-proposal" className="font-semibold">
            {t('assistant.proposal')}: {waiting.title}
          </h2>
          <p dir="ltr" className="text-start text-[13px] text-muted">
            {waiting.method} {waiting.path}
          </p>
          <pre
            dir="ltr"
            className="max-h-60 overflow-auto rounded-lg bg-surface p-2.5 text-start text-[12.5px]"
          >
            {JSON.stringify(waiting.input, null, 2)}
          </pre>
          <FormError error={decide.error} />
          <div className="flex flex-wrap gap-2.5">
            <Button busy={decide.isPending} onClick={() => decide.mutate(true)}>
              {t('assistant.yes')}
            </Button>
            <Button
              variant="secondary"
              disabled={decide.isPending}
              onClick={() => decide.mutate(false)}
            >
              {t('assistant.no')}
            </Button>
          </div>
        </section>
      )}
      {notice && (
        <p role="status" className="text-[13.5px] text-muted">
          {notice}
        </p>
      )}
      <FormError error={ask.error} />
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) ask.mutate(text.trim());
        }}
      >
        <Textarea
          aria-label={t('assistant.ask')}
          placeholder={t('assistant.placeholder')}
          value={text}
          rows={3}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex justify-end">
          <Button type="submit" busy={ask.isPending} disabled={!text.trim()}>
            {t('assistant.send')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
