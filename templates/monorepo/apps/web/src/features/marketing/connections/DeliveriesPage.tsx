import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { MarketingDelivery } from '@starter/api-types';
import { ago, instantDate, money, type Tone } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import { CONNECTIONS, ownProblem, providerIcon, PROVIDERS } from './connection';

const TONES: Record<MarketingDelivery['status'], Tone> = {
  sent: 'brand',
  pending: 'amber',
  failed: 'danger',
};
const STATUSES = Object.keys(TONES) as MarketingDelivery['status'][];

/** What each platform was told, and what it refused: the newest first. */
export function DeliveriesPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const providerName = (d: MarketingDelivery) =>
    t(`marketing.connections.providers.${d.provider}.name`);
  return (
    <RecordsPage<MarketingDelivery>
      resource="marketing"
      queryKey={[...keys.marketing, 'deliveries']}
      source={{ list: api.marketing.deliveries }}
      title={t('marketing.deliveries.title')}
      subtitle={t('marketing.deliveries.subtitle')}
      back={{ to: CONNECTIONS, label: t('marketing.connections.title') }}
      empty={t('marketing.deliveries.empty')}
      icon="history"
      filters={[
        {
          kind: 'select',
          key: 'provider',
          label: t('marketing.deliveries.provider'),
          all: t('marketing.deliveries.allProviders'),
          options: PROVIDERS.map((p) => ({
            value: p,
            label: t(`marketing.connections.providers.${p}.name`),
          })),
        },
        {
          kind: 'tabs',
          key: 'status',
          label: t('marketing.deliveries.status'),
          options: STATUSES.map((s) => ({
            value: s,
            label: t(`marketing.deliveries.statuses.${s}`),
          })),
        },
      ]}
      lead={{
        label: t('marketing.deliveries.provider'),
        title: providerName,
        icon: (d) => providerIcon(d.provider),
      }}
      columns={[
        {
          key: 'event',
          label: t('marketing.deliveries.event'),
          cell: (d) => {
            const event = t(`marketing.deliveries.events.${d.event}`);
            return (
              <div className="min-w-0">
                {/* What was sent from the site is a message: who sent it, one press away. */}
                {d.entityType === 'cms-messages' && can('cms-messages:view') ? (
                  <Link to={`/cms/messages/${d.entityId}`} className="font-medium text-brand">
                    {event}
                  </Link>
                ) : (
                  event
                )}
                {(d.reference || d.value !== null) && (
                  <span className="block text-[13px] text-faint">
                    {d.reference && <bdi>{d.reference}</bdi>}
                    {d.reference && d.value !== null && ' · '}
                    {d.value !== null && `${money(d.value)} ${t('common.sar')}`}
                  </span>
                )}
              </div>
            );
          },
        },
        {
          key: 'status',
          label: t('marketing.deliveries.status'),
          className: 'wrap',
          cell: (d) => <Status delivery={d} />,
        },
        {
          key: 'when',
          label: t('marketing.deliveries.when'),
          className: 'text-muted',
          cell: (d) => (
            <span title={instantDate(d.happenedAt)}>{ago(d.sentAt ?? d.happenedAt)}</span>
          ),
        },
      ]}
    />
  );
}

function Status({ delivery: d }: { delivery: MarketingDelivery }) {
  const { t } = useTranslation();
  const own = ownProblem(d.error);
  return (
    <div className="min-w-0">
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <Chip tone={TONES[d.status]}>{t(`marketing.deliveries.statuses.${d.status}`)}</Chip>
        {d.status !== 'sent' && d.attempts > 0 && (
          <span className="text-[12.5px] text-faint">
            {t('marketing.deliveries.attempts', { count: d.attempts })}
          </span>
        )}
      </span>
      {d.status !== 'sent' && d.error && (
        <span className="mt-1 block max-w-[60ch] text-[13px] break-words text-muted">
          {own ? t(`marketing.deliveries.problems.${own}`) : <bdi>{d.error}</bdi>}
        </span>
      )}
    </div>
  );
}
