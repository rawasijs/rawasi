import { useTranslation } from 'react-i18next';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import { readable } from './words';

const KINDS = ['requested', 'handedOver'] as const;

/** What visitors asked the site's chat: the latest first, each opened to read. */
export function VisitorChatsPage() {
  const { t } = useTranslation();
  return (
    <RecordsPage
      resource="visitor-chat"
      queryKey={keys.visitorChat}
      source={api.visitorChat}
      to="/visitor-chat"
      title={t('visitorChat.title')}
      subtitle={t('visitorChat.subtitle')}
      empty={t('visitorChat.empty')}
      icon="message"
      searchPlaceholder={t('visitorChat.searchPlaceholder')}
      filters={[
        {
          kind: 'tabs',
          key: 'kind',
          label: t('visitorChat.kind'),
          options: KINDS.map((k) => ({ value: k, label: t(`visitorChat.kinds.${k}`) })),
        },
      ]}
      lead={{
        label: t('visitorChat.first'),
        title: (c) => c.title,
        mark: (c) =>
          c.message ? (
            <Chip tone="brand">{t('visitorChat.request', { name: c.message.name })}</Chip>
          ) : (
            c.handedOver && <Chip tone="amber">{t('visitorChat.kinds.handedOver')}</Chip>
          ),
      }}
      columns={[
        {
          key: 'asked',
          label: t('visitorChat.asked'),
          className: 'whitespace-nowrap text-muted',
          cell: (c) => t('visitorChat.questions', { count: c.questions }),
        },
        {
          key: 'page',
          label: t('visitorChat.page'),
          className: 'text-muted',
          cell: (c) => (c.page ? <bdi dir="ltr">{readable(c.page)}</bdi> : '—'),
        },
        {
          key: 'last',
          label: t('visitorChat.last'),
          className: 'whitespace-nowrap text-muted',
          cell: (c) => ago(c.lastAt),
        },
      ]}
      removeText={t('visitorChat.remove.text')}
    />
  );
}
