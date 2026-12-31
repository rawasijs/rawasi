import { useTranslation } from 'react-i18next';
import type { Webhook } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { RecordsPage } from '@/components/records/RecordsPage';
import { useBackToSettings } from '@/layout/settings';
import { StateChip } from './state';

/** The systems told of what happens here. */
export function WebhooksPage() {
  const { t } = useTranslation();
  const back = useBackToSettings();
  return (
    <RecordsPage<Webhook>
      resource="webhooks"
      queryKey={keys.webhooks}
      source={{ list: api.webhooks.list }}
      to="/webhooks"
      back={back}
      title={t('webhooks.title')}
      subtitle={t('webhooks.subtitle')}
      add={t('webhooks.add')}
      empty={t('webhooks.empty')}
      icon="external"
      searchPlaceholder={t('webhooks.searchPlaceholder')}
      lead={{
        label: t('webhooks.system'),
        title: (w) => w.name,
        mark: (w) => <StateChip webhook={w} />,
        note: (w) => (
          <bdi dir="ltr" className="break-all">
            {w.url}
          </bdi>
        ),
      }}
      columns={[
        {
          key: 'events',
          label: t('webhooks.events'),
          className: 'text-muted',
          cell: (w) => t('webhooks.count', { count: w.events.length }),
        },
      ]}
    />
  );
}
