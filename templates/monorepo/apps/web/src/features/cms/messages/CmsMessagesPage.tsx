import { useTranslation } from 'react-i18next';
import { ago, mobile } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';

const STATUSES = ['new', 'read'] as const;

/** What visitors sent from the site's contact form: the newest first, opened to read and answer. */
export function CmsMessagesPage() {
  const { t } = useTranslation();
  return (
    <RecordsPage
      resource="cms-messages"
      queryKey={keys.cms.messages}
      source={api.cms.messages}
      to="/cms/messages"
      title={t('cms.messages.title')}
      subtitle={t('cms.messages.subtitle')}
      empty={t('cms.messages.empty')}
      icon="mail"
      searchPlaceholder={t('cms.messages.searchPlaceholder')}
      filters={[
        {
          kind: 'tabs',
          key: 'status',
          label: t('cms.stateFilter'),
          options: STATUSES.map((s) => ({ value: s, label: t(`cms.messages.statuses.${s}`) })),
        },
      ]}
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
          cell: (m) => <span className="line-clamp-2">{m.subject ?? m.body}</span>,
        },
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
