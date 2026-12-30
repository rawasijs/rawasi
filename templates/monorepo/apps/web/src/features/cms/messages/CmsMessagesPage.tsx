import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { ago, mobile } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import type { Filter } from '@/components/records/types';
// rawasi:feature follow-ups
import type { CmsMessage } from '@starter/api-types';
import { FollowUpCell } from '@/features/follow-ups/FollowUpState';
// rawasi:end follow-ups
// rawasi:feature marketing
import { campaignName } from '@rawasi/marketing';
import { CHANNEL_OPTIONS, channelName } from '@/features/marketing/channels';
// rawasi:end marketing

const STATUSES = ['new', 'read'] as const;

/** What visitors sent from the site's forms: the newest first, opened to read and answer. */
export function CmsMessagesPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const filters: Filter[] = [
    {
      kind: 'tabs',
      key: 'status',
      label: t('cms.stateFilter'),
      options: STATUSES.map((s) => ({ value: s, label: t(`cms.messages.statuses.${s}`) })),
    },
  ];
  if (can('cms-pages:view'))
    filters.push({
      kind: 'lookup',
      key: 'pageId',
      label: t('cms.messages.page'),
      all: t('cms.messages.allPages'),
      resource: 'cms/pages',
    });
  filters.push({
    kind: 'lookup',
    key: 'formId',
    label: t('cms.messages.form'),
    all: t('cms.messages.allForms'),
    resource: 'cms/forms',
  });
  // rawasi:feature marketing
  filters.push({
    kind: 'select',
    key: 'channel',
    label: t('marketing.channel'),
    all: t('marketing.allChannels'),
    options: CHANNEL_OPTIONS,
  });
  // rawasi:end marketing
  return (
    <RecordsPage
      resource="cms-messages"
      queryKey={keys.cms.messages}
      // rawasi:feature follow-ups
      also={[keys.followUps]}
      // rawasi:end follow-ups
      source={api.cms.messages}
      to="/cms/messages"
      title={t('cms.messages.title')}
      subtitle={t('cms.messages.subtitle')}
      empty={t('cms.messages.empty')}
      icon="mail"
      searchPlaceholder={t('cms.messages.searchPlaceholder')}
      filters={filters}
      lead={{
        label: t('cms.messages.from'),
        title: (m) => m.name,
        mark: (m) => !m.readAt && <Chip tone="brand">{t('cms.messages.new')}</Chip>,
        note: (m) => <bdi dir="ltr">{m.email ?? mobile(m.mobile)}</bdi>,
      }}
      columns={[
        {
          key: 'subject',
          label: t('cms.messages.subject'),
          className: 'text-muted',
          cell: (m) => (
            <div className="min-w-0">
              <span className="line-clamp-2">{m.subject ?? m.body}</span>
              {(m.form ?? m.page) && (
                <span className="block text-[13px] text-faint">
                  {[m.form?.name, m.page && t('cms.messages.fromPage', { page: m.page.title })]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
          ),
        },
        // rawasi:feature follow-ups
        ...(can('follow-ups:view')
          ? [
              {
                key: 'followUp',
                label: t('followUps.card'),
                cell: ({ followUp }: CmsMessage) => <FollowUpCell state={followUp} />,
              },
            ]
          : []),
        // rawasi:end follow-ups
        // rawasi:feature marketing
        {
          key: 'source',
          label: t('marketing.source.title'),
          className: 'text-muted',
          cell: ({ source }) =>
            source?.channel ? (
              <div className="min-w-0">
                {channelName(source.channel)}
                {source.utmCampaign && (
                  <span className="block text-[13px] text-faint">
                    <bdi>{campaignName(source.utmCampaign)}</bdi>
                  </span>
                )}
              </div>
            ) : (
              '—'
            ),
        },
        // rawasi:end marketing
        {
          key: 'received',
          label: t('cms.messages.received'),
          className: 'whitespace-nowrap text-muted',
          cell: (m) => ago(m.createdAt),
        },
      ]}
      removeText={t('cms.messages.remove.text')}
    />
  );
}
