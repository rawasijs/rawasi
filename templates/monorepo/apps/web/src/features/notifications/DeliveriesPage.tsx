import { useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { NotificationDeliveriesQuery, NotificationDelivery } from '@starter/api-types';
import type { Tone } from '@starter/shared';
import { instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { Select } from '@/components/Field';
import { FilterTabs } from '@/components/Filters';
import { Card, PageHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useBackToSettings } from '@/layout/settings';

const STATUSES = ['sent', 'skipped', 'failed'] as const;
type Status = (typeof STATUSES)[number];
const CHANNELS = ['email', 'sms', 'whatsapp', 'push', 'in_app'] as const;
type Channel = (typeof CHANNELS)[number];
const FILTERS = ['status', 'channel'] as const;
const TONES: Record<Status, Tone> = { sent: 'brand', skipped: 'stone', failed: 'danger' };

/** Every message the app tried to send, newest first: for the staff who answer "I got nothing". */
export function DeliveriesPage() {
  const { t } = useTranslation();
  const back = useBackToSettings();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const status = list.filters.status?.[0] as Status | undefined;
  const channel = list.filters.channel?.[0] as Channel | undefined;
  const query: NotificationDeliveriesQuery = {
    page: list.page,
    limit: list.limit,
    ...(status ? { status } : {}),
    ...(channel ? { channel } : {}),
  };
  const q = useQuery({
    queryKey: [...keys.notifications, 'deliveries', query],
    queryFn: () => api.notifications.deliveries(query),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        back={back}
        title={t('notifications.log.title')}
        subtitle={t('notifications.log.subtitle')}
      />
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs<'' | Status>
          label={t('notifications.log.status')}
          value={status ?? ''}
          options={[
            { value: '', label: t('common.all') },
            ...STATUSES.map((s) => ({ value: s, label: t(`notifications.log.statuses.${s}`) })),
          ]}
          onChange={(v) => list.setFilter('status', v || undefined)}
        />
        <span className="w-44">
          <Select
            aria-label={t('notifications.log.channel')}
            value={channel ?? ''}
            onChange={(e) => list.setFilter('channel', e.target.value || undefined)}
          >
            <option value="">{t('notifications.log.allChannels')}</option>
            {CHANNELS.map((c) => (
              <option key={c} value={c}>
                {t(`notifications.channels.${c}`)}
              </option>
            ))}
          </Select>
        </span>
      </div>
      <Card className="overflow-hidden" aria-label={t('notifications.log.title')}>
        {q.isPending ? (
          <Skeleton rows={6} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          <EmptyState icon="mail">
            {status || channel ? t('notifications.log.noMatch') : t('notifications.log.empty')}
          </EmptyState>
        ) : (
          <>
            <div className="relative md:overflow-x-auto">
              <table role="table" className="t records">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">
                      {t('notifications.log.template')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('notifications.log.channel')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('notifications.log.recipient')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('notifications.log.status')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('notifications.log.reason')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('notifications.log.when')}
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {q.data.data.map((d) => (
                    <Row key={d.id} delivery={d} />
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={list.page}
              limit={list.limit}
              total={q.data.meta.total}
              onPage={list.setPage}
            />
          </>
        )}
      </Card>
    </>
  );
}

function Row({ delivery: d }: { delivery: NotificationDelivery }) {
  const { t } = useTranslation();
  const status = d.status;
  return (
    <tr role="row">
      <th role="rowheader" scope="row" dir="ltr" className="text-start">
        {d.templateKey}
      </th>
      <td role="cell" data-phone="label" data-label={t('notifications.log.channel')}>
        {t(`notifications.channels.${d.channel}`)}
        {/* What an SMS cost: an Arabic one is 70 characters a message. */}
        {d.segments ? (
          <span className="block text-[12px] text-faint">
            {t('notifications.log.segments', { count: d.segments })}
          </span>
        ) : null}
      </td>
      <td
        role="cell"
        data-phone="label"
        data-label={t('notifications.log.recipient')}
        dir="ltr"
        className="text-start"
      >
        {d.recipient}
      </td>
      <td role="cell" data-phone="label" data-label={t('notifications.log.status')}>
        <Chip tone={TONES[status]}>{t(`notifications.log.statuses.${status}`)}</Chip>
      </td>
      <td
        role="cell"
        data-phone="label"
        data-label={t('notifications.log.reason')}
        dir="ltr"
        className="text-start text-faint"
      >
        {d.reason ?? '—'}
      </td>
      <td
        role="cell"
        data-phone="label"
        data-label={t('notifications.log.when')}
        className="num text-muted"
      >
        {instantDate(d.at)}
      </td>
    </tr>
  );
}
