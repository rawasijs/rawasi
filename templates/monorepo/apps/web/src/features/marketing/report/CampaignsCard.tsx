import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { CampaignResults, ChannelResults } from '@starter/api-types';
import { COMMA } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Select } from '@/components/Field';
import { SearchBox } from '@/components/Filters';
import { Card, CardHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { useFromPage } from '@/components/records/address';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { CHANNEL_OPTIONS, channelName } from '../channels';
import { ResultsTable, type ResultsRow } from './ResultsTable';

const FILTERS = ['channel'] as const;

/** Each campaign of the period under the name its links carry, with its channels and its pages. */
export function CampaignsCard({ from, to }: { from: string; to: string }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [params, setParams] = useSearchParams();
  const fromHere = useFromPage(t('marketing.report.title'));
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const channel = CHANNEL_OPTIONS.find((c) => c.value === list.filters.channel?.[0])?.value;
  const query = {
    from,
    to,
    channel,
    search: list.search || undefined,
    page: list.page,
    limit: list.limit,
  };
  const q = useQuery({
    queryKey: [...keys.marketing, 'campaigns', query],
    queryFn: () => api.marketing.campaigns.list(query),
    placeholderData: keepPreviousData,
  });
  const nameOf = (c: ChannelResults) =>
    c.channel ? channelName(c.channel) : t('marketing.unknown');
  const rowOf = (c: CampaignResults): ResultsRow => {
    const channels = c.channels.map(nameOf).join(COMMA);
    const several = c.channels.length > 1;
    const alone = !several && channels;
    return {
      id: c.key,
      name: c.name,
      results: c,
      note: (alone || c.pages.length > 0) && (
        <span className="flex flex-wrap gap-x-3 gap-y-0.5">
          {alone && <span>{alone}</span>}
          {c.pages.map((page) =>
            can('cms-pages:view') ? (
              <Link
                key={page.id}
                to={`/marketing/pages/${page.id}`}
                state={fromHere}
                className="font-medium text-brand no-underline hover:underline"
              >
                <bdi>{page.title}</bdi>
              </Link>
            ) : (
              <bdi key={page.id}>{page.title}</bdi>
            ),
          )}
        </span>
      ),
      partsName: channels,
      parts: several
        ? c.channels.map((part) => ({
            id: `${c.key} ${part.channel}`,
            name: nameOf(part),
            results: part,
          }))
        : undefined,
    };
  };
  return (
    <Card aria-labelledby="campaigns" className="min-w-0 overflow-hidden">
      <CardHeader
        id="campaigns"
        title={t('marketing.report.campaigns')}
        aside={
          <span className="text-[13px] text-muted">{t('marketing.report.campaignsHint')}</span>
        }
      />
      <div className="flex flex-wrap items-center gap-3 px-4 pb-3.5">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('marketing.report.searchCampaign')}
          className="sm:max-w-[340px]"
        />
        <span className="min-w-[150px]">
          <Select
            aria-label={t('marketing.channel')}
            value={channel ?? ''}
            onChange={(e) => list.setFilter('channel', e.target.value || undefined)}
          >
            <option value="">{t('marketing.allChannels')}</option>
            {CHANNEL_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </span>
      </div>
      {q.isPending ? (
        <Skeleton rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState icon="megaphone">
          {list.search || channel ? t('common.noMatch') : t('marketing.report.noCampaigns')}
        </EmptyState>
      ) : (
        <div className={q.isPlaceholderData ? 'opacity-60' : undefined}>
          <ResultsTable rows={q.data.data.map(rowOf)} lead={t('marketing.campaign')} />
          <Pagination
            page={list.page}
            limit={list.limit}
            total={q.data.meta.total}
            onPage={list.setPage}
          />
        </div>
      )}
    </Card>
  );
}
