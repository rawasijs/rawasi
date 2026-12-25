import { useEffect } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CmsMessage } from '@starter/api-types';
import { ago, instantDate, mobile } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Facts } from '@/components/Facts';
import { Card } from '@/components/Layout';
import { AsideCard, OpenRecord, RecordPage, type ListLink } from '@/components/records/RecordPage';
import { FormError } from '@/components/States';
// rawasi:feature marketing
import { SourceCard } from '@/features/marketing/SourceCard';
// rawasi:end marketing

/** One message from the site: what they wrote, who they are, and the ways to answer. */
export function CmsMessagePage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.cms.messages}
      read={api.cms.messages.get}
      back={{ to: '/cms/messages', label: t('cms.messages.title') }}
    >
      {(message, back) => message && <MessageRecord message={message} back={back} />}
    </OpenRecord>
  );
}

function MessageRecord({ message, back }: { message: CmsMessage; back: ListLink }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const client = useQueryClient();
  const canUpdate = can('cms-messages:update');
  const mark = useMutation({
    mutationFn: (read: boolean) => api.cms.messages.update(message.id, { read }),
    onSuccess: (saved) => {
      client.setQueryData([...keys.cms.messages, message.id], saved);
      void client.invalidateQueries({ queryKey: keys.cms.messages });
    },
  });
  // Opening a new message reads it.
  const { mutate } = mark;
  const unread = !message.readAt;
  useEffect(() => {
    if (canUpdate && unread) mutate(true);
    // Once, when it is opened: it may be marked new again while it is read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const digits = message.mobile?.replace(/\D/g, '');
  const { page } = message;

  return (
    <RecordPage
      resource="cms-messages"
      queryKey={keys.cms.messages}
      row={message}
      back={back}
      title={
        message.subject ??
        (page ? t('cms.messages.fromPage', { page: page.title }) : t('cms.messages.noSubject'))
      }
      mark={unread && <Chip tone="brand">{t('cms.messages.new')}</Chip>}
      subtitle={t('cms.messages.sent', { name: message.name, when: ago(message.createdAt) })}
      actions={
        canUpdate && (
          <Button
            variant="secondary"
            icon="mail"
            busy={mark.isPending}
            onClick={() => mark.mutate(unread)}
          >
            {t(unread ? 'cms.messages.markRead' : 'cms.messages.markNew')}
          </Button>
        )
      }
      remove={{
        run: () => api.cms.messages.remove(message.id),
        title: t('cms.messages.remove.title', { name: message.name }),
        text: t('cms.messages.remove.text'),
        done: t('cms.messages.remove.done'),
      }}
      aside={
        <>
          <AsideCard title={t('cms.messages.from')}>
            <Facts
              facts={[
                [t('cms.messages.name'), message.name],
                [
                  t('cms.messages.email'),
                  message.email && (
                    <a href={`mailto:${message.email}`} className="text-brand">
                      <bdi dir="ltr">{message.email}</bdi>
                    </a>
                  ),
                ],
                [
                  t('cms.messages.mobile'),
                  message.mobile && (
                    <a href={`tel:${message.mobile}`} className="text-brand">
                      <bdi dir="ltr">{mobile(message.mobile)}</bdi>
                    </a>
                  ),
                ],
                [
                  t('cms.messages.page'),
                  page && can('cms-pages:view') ? (
                    <Link to={`/cms/pages/${page.id}`} className="text-brand">
                      {page.title}
                    </Link>
                  ) : (
                    page?.title
                  ),
                ],
                [t('cms.language'), t(`cms.locales.${message.locale}`)],
                [t('cms.messages.received'), instantDate(message.createdAt)],
              ]}
            />
            <span className="flex flex-wrap gap-2">
              {message.email && (
                <ButtonLink
                  to={`mailto:${message.email}?subject=${encodeURIComponent(message.subject ?? '')}`}
                  icon="mail"
                >
                  {t('cms.messages.reply')}
                </ButtonLink>
              )}
              {digits && (
                <ButtonLink
                  to={`https://wa.me/${digits}`}
                  target="_blank"
                  rel="noreferrer"
                  variant={message.email ? 'secondary' : 'primary'}
                  icon="whatsapp"
                >
                  {t('cms.messages.whatsapp')}
                </ButtonLink>
              )}
            </span>
          </AsideCard>
          {/* rawasi:feature marketing */}
          <SourceCard source={message.source} />
          {/* rawasi:end marketing */}
        </>
      }
    >
      <Card aria-label={t('cms.messages.text')} className="p-4 sm:p-6">
        {message.body ? (
          <p className="max-w-[75ch] text-[15.5px] leading-loose break-words whitespace-pre-wrap">
            {message.body}
          </p>
        ) : (
          <p className="text-muted">{t('cms.messages.noText')}</p>
        )}
      </Card>
      <FormError error={mark.error} />
    </RecordPage>
  );
}
