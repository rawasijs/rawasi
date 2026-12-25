import { useCan } from '@rawasi/react-hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ChannelResults } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { useFromPage } from '@/components/records/address';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { channelName } from '../channels';
import { PeriodBar } from '../period/PeriodBar';
import { usePeriod } from '../period/usePeriod';
import { CampaignsCard } from './CampaignsCard';
import { DaysCard } from './DaysCard';
import { ResultsTable, type ResultsRow } from './ResultsTable';
import { Totals } from './Totals';

/** Where customers come from, what each request cost, and what came back of it. */
export function MarketingReportPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const period = usePeriod();
  const { from, to } = period;
  const q = useQuery({
    queryKey: [...keys.marketing, 'report', from, to],
    queryFn: () => api.marketing.report({ from, to }),
    placeholderData: keepPreviousData,
  });
  const title = t('marketing.report.title');
  const fromHere = useFromPage(title);
  const rowOf = (c: ChannelResults): ResultsRow => {
    const name = c.channel ? channelName(c.channel) : t('marketing.unknown');
    return {
      id: c.channel ?? 'unknown',
      name,
      results: c,
      link:
        c.channel && c.leads > 0 && can('cms-messages:view')
          ? {
              to: `/cms/messages?channel=${c.channel}`,
              title: t('marketing.report.requestsOf', { name }),
            }
          : undefined,
    };
  };
  return (
    <>
      <PageHeader
        title={title}
        subtitle={t('marketing.report.subtitle')}
        actions={
          can('marketing-spends:create') && (
            <ButtonLink to="/marketing/spends/new" state={fromHere} icon="plus">
              {t('marketing.spends.add')}
            </ButtonLink>
          )
        }
      />
      <PeriodBar period={period} />
      {q.isPending ? (
        <Skeleton rows={6} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div
          aria-busy={q.isPlaceholderData || undefined}
          className={`flex flex-col gap-5 ${q.isPlaceholderData ? 'opacity-60' : ''}`}
        >
          <Totals now={q.data.total} before={q.data.previous} />
          <DaysCard days={q.data.days} total={q.data.total} />
          <Card aria-labelledby="channels" className="min-w-0 overflow-hidden">
            <CardHeader
              id="channels"
              title={t('marketing.report.channels')}
              aside={<span className="text-[13px] text-muted">{t('marketing.report.share')}</span>}
            />
            {q.data.channels.length === 0 ? (
              <EmptyState icon="chart">{t('marketing.nothing')}</EmptyState>
            ) : (
              <ResultsTable
                rows={q.data.channels.map(rowOf)}
                lead={t('marketing.channel')}
                total={q.data.total.leads + q.data.total.applications}
              />
            )}
          </Card>
        </div>
      )}
      <CampaignsCard from={from} to={to} />
    </>
  );
}
