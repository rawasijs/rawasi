import { useState } from 'react';
import { HttpError } from '@rawasi/http';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { WhatsAppConversation, WhatsAppMessage } from '@starter/api-types';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Input, Textarea } from '@/components/Field';
import { SearchBox } from '@/components/Filters';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { fieldError } from '@/lib/errors';

/** New messages arrive by Meta's webhook: the open screens look again this often. */
const REFRESH_MS = 15_000;
const CONTACT = /^\+?([1-9]\d{7,14})$/;

/**
 * The organization's WhatsApp: its conversations with customers on the side, the open one (in the
 * address, `?c=<number>`) with its messages, and the reply: free text within 24 hours of the
 * customer's last message, an approved template after them (or to start a conversation).
 */
export function WhatsAppPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const [params, setParams] = useSearchParams();
  const open = params.get('c') ?? undefined;
  const number = useQuery({
    queryKey: [...keys.whatsapp, 'number'],
    queryFn: api.whatsapp.number,
    enabled: can('whatsapp-settings:view'),
  });
  const choose = (contact?: string) => setParams(contact ? { c: contact } : {}, { replace: true });

  return (
    <>
      <PageHeader
        title={t('whatsapp.title')}
        subtitle={t('whatsapp.subtitle')}
        actions={
          can('whatsapp-settings:view') ? (
            <Link to="/whatsapp/settings" className="text-[13.5px]">
              {t('whatsapp.settings')}
            </Link>
          ) : undefined
        }
      />
      {number.data && !number.data.connected && (
        <p
          role="status"
          className="mb-4 rounded-[10px] bg-amber-soft px-3 py-2.5 text-[13.5px] text-amber"
        >
          {t('whatsapp.notConnected')}{' '}
          <Link to="/whatsapp/settings">{t('whatsapp.connectFirst')}</Link>
        </p>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <Conversations open={open} onOpen={choose} />
        {open ? (
          <Thread key={open} contact={open} />
        ) : (
          <Card className="min-w-0 flex-[3_1_420px] p-4">
            <EmptyState>{t('whatsapp.pick')}</EmptyState>
          </Card>
        )}
      </div>
    </>
  );
}

function Conversations({ open, onOpen }: { open?: string; onOpen: (contact: string) => void }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [search, setSearch] = useState('');
  const [starting, setStarting] = useState(false);
  const [number, setNumber] = useState('');
  const q = useQuery({
    queryKey: [...keys.whatsapp, 'conversations', search],
    queryFn: () => api.whatsapp.conversations({ limit: 50, ...(search ? { search } : {}) }),
    refetchInterval: REFRESH_MS,
  });
  const digits = CONTACT.exec(number.trim())?.[1];
  return (
    <Card
      as="aside"
      className="min-w-0 flex-[1_1_260px] overflow-hidden"
      aria-label={t('whatsapp.conversations')}
    >
      <CardHeader
        title={t('whatsapp.conversations')}
        aside={
          can('whatsapp:send') ? (
            <Button variant="secondary" icon="plus" onClick={() => setStarting((s) => !s)}>
              {t('whatsapp.newConversation')}
            </Button>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-3 px-4 pb-3">
        {starting && (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (digits) {
                onOpen(digits);
                setStarting(false);
                setNumber('');
              }
            }}
          >
            <Field
              className="flex-1"
              label={t('whatsapp.newNumber')}
              hint={t('whatsapp.newNumberHint')}
            >
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  inputMode="tel"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                />
              )}
            </Field>
            <Button type="submit" disabled={!digits}>
              {t('whatsapp.open')}
            </Button>
          </form>
        )}
        <SearchBox value={search} onSearch={setSearch} placeholder={t('whatsapp.search')} />
      </div>
      {q.isPending ? (
        <Skeleton rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <p className="px-4 pb-4 text-faint">
          {search ? t('whatsapp.noMatch') : t('whatsapp.empty')}
        </p>
      ) : (
        <ul className="flex flex-col pb-2">
          {q.data.data.map((c) => (
            <li key={c.contact}>
              <button
                type="button"
                aria-current={c.contact === open ? 'page' : undefined}
                onClick={() => onOpen(c.contact)}
                className={`flex w-full flex-col gap-0.5 px-4 py-2.5 text-start hover:bg-sunken ${c.contact === open ? 'bg-brand-soft' : ''}`}
              >
                <span className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(c)}</span>
                  <span className="text-[12px] text-faint">{ago(c.lastMessageAt)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-[13px] text-muted">
                    {c.lastText ?? '—'}
                  </span>
                  {c.unanswered > 0 && (
                    <Chip tone="amber">{t('whatsapp.unanswered', { count: c.unanswered })}</Chip>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const nameOf = (c: Pick<WhatsAppConversation, 'contact' | 'contactName'>) =>
  c.contactName ?? `+${c.contact}`;

function Thread({ contact }: { contact: string }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const conversation = useQuery({
    queryKey: [...keys.whatsapp, 'conversation', contact],
    // A number nobody has written from yet is a new conversation: it starts with a template.
    queryFn: async () => {
      try {
        return await api.whatsapp.conversation(contact);
      } catch (e) {
        if (e instanceof HttpError && e.status === 404) return null;
        throw e;
      }
    },
    refetchInterval: REFRESH_MS,
  });
  const messages = useQuery({
    queryKey: [...keys.whatsapp, 'messages', contact],
    queryFn: () => api.whatsapp.messages(contact, { limit: 50 }),
    refetchInterval: REFRESH_MS,
  });
  const title = conversation.data ? nameOf(conversation.data) : `+${contact}`;
  const canReply = conversation.data?.canReply ?? false;

  return (
    <Card className="flex min-w-0 flex-[3_1_420px] flex-col gap-3 p-4" aria-label={title}>
      <h2 className="text-[17px] font-semibold">
        {title}
        {conversation.data?.contactName && (
          <span dir="ltr" className="ms-2 text-[13px] font-normal text-faint">
            +{contact}
          </span>
        )}
      </h2>
      {messages.isPending || conversation.isPending ? (
        <Skeleton rows={4} />
      ) : messages.isError ? (
        <ErrorState error={messages.error} onRetry={() => void messages.refetch()} />
      ) : conversation.isError ? (
        <ErrorState error={conversation.error} onRetry={() => void conversation.refetch()} />
      ) : messages.data.data.length === 0 ? (
        <EmptyState>{t('whatsapp.noMessages')}</EmptyState>
      ) : (
        <ol className="flex flex-col gap-2.5" aria-live="polite" aria-label={title}>
          {[...messages.data.data].reverse().map((m) => (
            <Bubble key={m.id} message={m} />
          ))}
        </ol>
      )}
      {can('whatsapp:send') &&
        !conversation.isPending &&
        (canReply ? <ReplyForm contact={contact} /> : <TemplateForm contact={contact} />)}
    </Card>
  );
}

function Bubble({ message: m }: { message: WhatsAppMessage }) {
  const { t } = useTranslation();
  const mine = m.direction === 'out';
  return (
    <li
      className={`flex max-w-[85%] flex-col gap-1 rounded-xl px-3.5 py-2.5 ${mine ? 'ms-auto bg-brand-soft' : 'me-auto bg-sunken'}`}
    >
      <span className="sr-only">{mine ? t('assistant.roles.user') : t('whatsapp.customer')}: </span>
      <span className="whitespace-pre-wrap">{m.text ?? `[${m.type}]`}</span>
      <span className="text-[12px] text-faint">
        {ago(m.at)}
        {mine && m.status ? ` · ${t(`whatsapp.statuses.${m.status}`)}` : ''}
        {m.sentBy ? ` · ${t('whatsapp.sentBy', { name: m.sentBy.name })}` : ''}
      </span>
    </li>
  );
}

/** After a send: the thread, its conversation and the inbox look again. */
function useSend(contact: string, after: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Parameters<typeof api.whatsapp.send>[1]) => api.whatsapp.send(contact, body),
    onSuccess: () => {
      after();
      void client.invalidateQueries({ queryKey: keys.whatsapp });
    },
  });
}

function ReplyForm({ contact }: { contact: string }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const send = useSend(contact, () => setText(''));
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) send.mutate({ text: text.trim() });
      }}
    >
      <FormError error={send.error} />
      <Textarea
        aria-label={t('whatsapp.reply')}
        placeholder={t('whatsapp.placeholder')}
        value={text}
        rows={3}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex justify-end">
        <Button type="submit" busy={send.isPending} disabled={!text.trim()}>
          {t('whatsapp.send')}
        </Button>
      </div>
    </form>
  );
}

function TemplateForm({ contact }: { contact: string }) {
  const { t } = useTranslation();
  const [template, setTemplate] = useState('');
  const [language, setLanguage] = useState('ar');
  const [params, setParams] = useState('');
  const send = useSend(contact, () => {
    setTemplate('');
    setParams('');
  });
  const values = params
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate({ template: template.trim(), language: language.trim(), params: values });
      }}
    >
      <p
        role="status"
        className="rounded-[10px] bg-amber-soft px-3 py-2.5 text-[13.5px] text-amber"
      >
        {t('whatsapp.windowClosed')}
      </p>
      <FormError error={send.error} />
      <div className="flex flex-wrap gap-3">
        <Field
          className="flex-[2_1_220px]"
          label={t('whatsapp.template')}
          hint={t('whatsapp.templateHint')}
          error={fieldError(send.error, 'template')}
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
            />
          )}
        </Field>
        <Field
          className="flex-[1_1_100px]"
          label={t('whatsapp.language')}
          error={fieldError(send.error, 'language')}
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label={t('whatsapp.params')} hint={t('whatsapp.paramsHint')}>
        {(p) => (
          <Textarea {...p} rows={2} value={params} onChange={(e) => setParams(e.target.value)} />
        )}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" busy={send.isPending} disabled={!template.trim()}>
          {t('whatsapp.sendTemplate')}
        </Button>
      </div>
    </form>
  );
}
