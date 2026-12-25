import { useTranslation } from 'react-i18next';
import type { MarketingSpend } from '@starter/api-types';
import { civilDate, money, whole } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { RecordsPage } from '@/components/records/RecordsPage';
import { CHANNEL_OPTIONS, channelName } from '../channels';
import { SPENDS, SPENDS_KEY } from './spend';

/** What was paid for adverts, a channel and some days at a time: what a request's cost comes from. */
export function SpendsPage() {
  const { t } = useTranslation();
  return (
    <RecordsPage<MarketingSpend>
      resource="marketing-spends"
      queryKey={SPENDS_KEY}
      also={[keys.marketing]}
      source={{ list: api.marketing.spends.list, remove: api.marketing.spends.remove }}
      to={SPENDS}
      title={t('marketing.spends.title')}
      subtitle={t('marketing.spends.subtitle')}
      add={t('marketing.spends.add')}
      empty={t('marketing.spends.empty')}
      icon="wallet"
      searchPlaceholder={t('marketing.spends.searchPlaceholder')}
      filters={[
        {
          kind: 'select',
          key: 'channel',
          label: t('marketing.channel'),
          all: t('marketing.allChannels'),
          options: CHANNEL_OPTIONS,
        },
      ]}
      lead={{
        label: t('marketing.channel'),
        title: (s) => channelName(s.channel),
        note: (s) => s.campaign && <bdi>{s.campaign}</bdi>,
      }}
      columns={[
        {
          key: 'days',
          label: t('marketing.spends.days'),
          cell: (s) =>
            s.startsOn === s.endsOn
              ? civilDate(s.startsOn)
              : `${civilDate(s.startsOn, false)} – ${civilDate(s.endsOn)}`,
        },
        {
          key: 'amount',
          label: t('marketing.spends.amount'),
          className: 'num font-semibold',
          cell: (s) => `${money(s.amount)} ${t('common.sar')}`,
        },
        {
          key: 'clicks',
          label: t('marketing.spends.clicks'),
          className: 'num',
          cell: (s) => (s.clicks === null ? '—' : whole(s.clicks)),
        },
        {
          key: 'impressions',
          label: t('marketing.spends.impressions'),
          className: 'num',
          cell: (s) => (s.impressions === null ? '—' : whole(s.impressions)),
        },
      ]}
      removeText={t('marketing.spends.removeText')}
    />
  );
}
