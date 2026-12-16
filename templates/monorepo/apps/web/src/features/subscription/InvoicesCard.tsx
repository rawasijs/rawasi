import { useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { SubscriptionInvoice } from '@starter/api-types';
import { instantDate, invoiceTone, money } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Card, CardHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';

/** My invoices, newest first, a page at a time; an open one can be paid from here. */
export function InvoicesCard({
  mayPay,
  paying,
  onPay,
}: {
  mayPay: boolean;
  paying: boolean;
  onPay: (invoice: SubscriptionInvoice) => void;
}) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
  });
  const query = { page: list.page, limit: list.limit };
  const q = useQuery({
    queryKey: [...keys.subscriptionInvoices, query],
    queryFn: () => api.subscriptions.invoices(query),
    placeholderData: keepPreviousData,
  });

  return (
    <Card aria-labelledby="invoices-title" className="overflow-hidden">
      <CardHeader id="invoices-title" title={t('subscription.invoices.title')} />
      {q.isPending ? (
        <Skeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState>{t('subscription.invoices.empty')}</EmptyState>
      ) : (
        <>
          <ul className="flex flex-col">
            {q.data.data.map((invoice) => (
              <li
                key={invoice.id}
                className="flex flex-wrap items-center gap-3 border-t border-line-soft px-4 py-3"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">
                    {t(`subscription.invoices.reason.${invoice.reason}`)}
                  </span>
                  <span className="text-[12.5px] text-faint">{instantDate(invoice.createdAt)}</span>
                </span>
                <span className="flex flex-col items-end">
                  <span className="font-semibold tabular-nums">
                    {t('subscription.invoices.amount', { amount: money(invoice.total) })}
                  </span>
                  <span className="text-[12.5px] text-faint tabular-nums">
                    {t('subscription.invoices.vat', { amount: money(invoice.vat) })}
                  </span>
                </span>
                <Chip tone={invoiceTone(invoice.status)}>
                  {t(`subscription.invoices.status.${invoice.status}`)}
                </Chip>
                {mayPay && invoice.status === 'open' && (
                  <Button variant="outline" busy={paying} onClick={() => onPay(invoice)}>
                    {t('subscription.pay')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Pagination
            page={q.data.meta.page}
            limit={q.data.meta.limit}
            total={q.data.meta.total}
            onPage={list.setPage}
          />
        </>
      )}
    </Card>
  );
}
