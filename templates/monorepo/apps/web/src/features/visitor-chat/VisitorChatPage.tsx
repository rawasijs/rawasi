import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { VisitorChat } from '@starter/api-types';
import { ago, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { Facts } from '@/components/Facts';
import { Card } from '@/components/Layout';
import { AsideCard, OpenRecord, RecordPage, type ListLink } from '@/components/records/RecordPage';
import { plain, readable } from './words';

/** One visitor's chat, as it was said, with the message it became. */
export function VisitorChatPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.visitorChat}
      read={api.visitorChat.get}
      back={{ to: '/visitor-chat', label: t('visitorChat.title') }}
    >
      {(chat, back) => chat && <ChatRecord chat={chat} back={back} />}
    </OpenRecord>
  );
}

function ChatRecord({ chat, back }: { chat: VisitorChat; back: ListLink }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const { message } = chat;
  return (
    <RecordPage
      resource="visitor-chat"
      queryKey={keys.visitorChat}
      row={chat}
      back={back}
      title={<span dir="auto">{chat.title}</span>}
      mark={
        !message && chat.handedOver && <Chip tone="amber">{t('visitorChat.kinds.handedOver')}</Chip>
      }
      subtitle={ago(chat.lastAt)}
      remove={{
        run: () => api.visitorChat.remove(chat.id),
        title: t('visitorChat.remove.title'),
        text: t('visitorChat.remove.text'),
        done: t('visitorChat.remove.done'),
      }}
      aside={
        <AsideCard title={t('visitorChat.about')}>
          <Facts
            facts={[
              [t('visitorChat.asked'), t('visitorChat.questions', { count: chat.questions })],
              [t('visitorChat.page'), chat.page && <bdi dir="ltr">{readable(chat.page)}</bdi>],
              [t('visitorChat.language'), t(`cms.locales.${chat.locale === 'en' ? 'en' : 'ar'}`)],
              [t('visitorChat.began'), instantDate(chat.createdAt)],
            ]}
          />
          {message && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Chip tone="brand">{t('visitorChat.request', { name: message.name })}</Chip>
              {can('cms-messages:view') && (
                <Link to={`/cms/messages/${message.id}`} className="font-semibold text-brand">
                  {t('visitorChat.openRequest')}
                </Link>
              )}
            </p>
          )}
        </AsideCard>
      }
    >
      <Card aria-label={t('visitorChat.said')} className="p-4 sm:p-6">
        <ol className="flex flex-col gap-3">
          {chat.messages.map((m) => {
            const mine = m.role === 'visitor';
            return (
              <li
                key={m.id}
                className={`flex max-w-[88%] flex-col gap-0.5 rounded-2xl px-3.5 py-2.5 ${mine ? 'self-start bg-brand-soft' : 'self-end bg-sunken'}`}
              >
                <span className="text-[12px] font-semibold text-muted">
                  {t(mine ? 'visitorChat.visitor' : 'visitorChat.assistant')}
                </span>
                <span dir="auto" className="break-words whitespace-pre-wrap">
                  {mine ? m.text : plain(m.text)}
                </span>
              </li>
            );
          })}
        </ol>
      </Card>
    </RecordPage>
  );
}
