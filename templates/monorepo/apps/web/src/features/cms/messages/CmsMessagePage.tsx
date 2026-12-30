import { useEffect } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CmsMessage } from '@starter/api-types';
import { ago, instantDate, mobile } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ContactLinks } from '@/components/Contact';
import { Facts } from '@/components/Facts';
import { Card } from '@/components/Layout';
import { AsideCard, OpenRecord, RecordPage, type ListLink } from '@/components/records/RecordPage';
import { FormError } from '@/components/States';
// rawasi:feature follow-ups
import { FollowUpCard } from '@/features/follow-ups/FollowUpCard';
import { FollowUpStory } from '@/features/follow-ups/FollowUpStory';
// rawasi:end follow-ups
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
  const { page, form, answers } = message;
  // rawasi:feature follow-ups
  const record = { entityType: 'cms-messages', entityId: message.id };
  // rawasi:end follow-ups

  return (
    <RecordPage
      resource="cms-messages"
      queryKey={keys.cms.messages}
      // rawasi:feature follow-ups
      also={[keys.followUps]}
      // rawasi:end follow-ups
      row={message}
      back={back}
      title={
        message.subject ??
        form?.name ??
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
                [
                  t('cms.messages.form'),
                  form && can('cms-forms:view') ? (
                    <Link to={`/cms/forms/${form.id}`} className="text-brand">
                      {form.name}
                    </Link>
                  ) : (
                    form?.name
                  ),
                ],
                [t('cms.language'), t(`cms.locales.${message.locale}`)],
                [t('cms.messages.received'), instantDate(message.createdAt)],
              ]}
            />
            <ContactLinks
              name={message.name}
              phone={message.mobile}
              email={message.email}
              subject={message.subject}
            />
          </AsideCard>
          {/* rawasi:feature follow-ups */}
          <FollowUpCard record={record} />
          {/* rawasi:end follow-ups */}
          {/* rawasi:feature marketing */}
          <SourceCard source={message.source} />
          {/* rawasi:end marketing */}
        </>
      }
      // rawasi:feature follow-ups
      story={<FollowUpStory record={record} />}
      // rawasi:end follow-ups
    >
      <Card aria-label={t('cms.messages.text')} className="p-4 sm:p-6">
        {answers.length > 0 ? (
          <Answers answers={answers} />
        ) : message.body ? (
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

/** What they answered of a form of the staff's, each under what it was asked. */
function Answers({ answers }: { answers: CmsMessage['answers'] }) {
  return (
    <dl className="flex max-w-[75ch] flex-col gap-4">
      {answers.map((a) => (
        <div key={a.field} className="flex flex-col gap-0.5">
          <dt className="text-[13.5px] text-muted">{a.label}</dt>
          <dd className="text-[15.5px] leading-relaxed font-medium break-words whitespace-pre-wrap">
            <bdi>{a.kind === 'mobile' ? mobile(a.value) : a.value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}
