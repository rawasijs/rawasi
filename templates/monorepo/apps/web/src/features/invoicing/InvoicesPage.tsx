import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { TaxInvoicesQuery, TaxInvoiceSummary } from '@starter/api-types';
import { instantDate, invoiceStatusTone, money, zatcaTone } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card, PageHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';

const STATUSES = ['draft', 'issued'] as const;
type Status = (typeof STATUSES)[number];
const FILTERS = ['status'] as const;

/** Invoices and credit notes, newest first, 20 a page: by status, by number or buyer. */
export function InvoicesPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const status = list.filters.status?.[0] as Status | undefined;
  const query: TaxInvoicesQuery = {
    page: list.page,
    limit: list.limit,
    ...(list.search ? { search: list.search } : {}),
    ...(status ? { status } : {}),
  };
  const q = useQuery({
    queryKey: [...keys.invoicing, 'list', query],
    queryFn: () => api.invoicing.list(query),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title={t('invoicing.title')}
        subtitle={t('invoicing.subtitle')}
        actions={
          <div className="flex flex-wrap gap-2.5">
            {can('invoicing-settings:view') && (
              <ButtonLink to="/invoicing/settings" variant="secondary" icon="settings">
                {t('invoicing.settings')}
              </ButtonLink>
            )}
            {can('invoicing-invoices:create') && (
              <ButtonLink to="/invoicing/new" icon="plus">
                {t('invoicing.new')}
              </ButtonLink>
            )}
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs<'' | Status>
          label={t('invoicing.status')}
          value={status ?? ''}
          options={[
            { value: '', label: t('common.all') },
            ...STATUSES.map((s) => ({ value: s, label: t(`invoicing.statuses.${s}`) })),
          ]}
          onChange={(v) => list.setFilter('status', v || undefined)}
        />
        <SearchBox
          className="flex-[1_1_260px]"
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('invoicing.searchPlaceholder')}
        />
      </div>
      <Card className="overflow-hidden" aria-label={t('invoicing.title')}>
        {q.isPending ? (
          <Skeleton rows={6} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          <EmptyState icon="card">
            {status || list.search ? t('invoicing.noMatch') : t('invoicing.empty')}
          </EmptyState>
        ) : (
          <>
            <div className="relative md:overflow-x-auto">
              <table role="table" className="t records">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">
                      {t('invoicing.number')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('invoicing.buyer')}
                    </th>
                    <th role="columnheader" scope="col" className="text-end">
                      {t('invoicing.total')} ({t('common.sar')})
                    </th>
                    <th role="columnheader" scope="col">
                      {t('invoicing.issuedAt')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('invoicing.status')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('invoicing.zatca')}
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {q.data.data.map((row) => (
                    <Row key={row.id} row={row} />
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

function Row({ row }: { row: TaxInvoiceSummary }) {
  const { t } = useTranslation();
  return (
    <tr role="row">
      <th role="rowheader" scope="row">
        <Link to={`/invoicing/${row.id}`} className="flex flex-col font-semibold">
          <span dir="ltr" className="num text-start">
            {row.number ?? t('invoicing.draftNumber')}
          </span>
          <span className="text-[12.5px] font-normal text-faint">
            {t(`invoicing.kinds.${row.kind}`)} · {t(`invoicing.types.${row.type}`)}
          </span>
        </Link>
      </th>
      <td role="cell" data-phone="label" data-label={t('invoicing.buyer')}>
        {row.buyerName ?? <span className="text-faint">{t('invoicing.noBuyer')}</span>}
      </td>
      <td role="cell" data-phone="label" data-label={t('invoicing.total')} className="num text-end">
        {money(row.grandTotal)}
      </td>
      <td
        role="cell"
        data-phone="label"
        data-label={t('invoicing.issuedAt')}
        className="num text-muted"
      >
        {row.issuedAt ? instantDate(row.issuedAt) : '—'}
      </td>
      <td role="cell" data-phone="label" data-label={t('invoicing.status')}>
        <Chip tone={invoiceStatusTone(row.status)}>{t(`invoicing.statuses.${row.status}`)}</Chip>
      </td>
      <td role="cell" data-phone="label" data-label={t('invoicing.zatca')}>
        <Chip tone={zatcaTone[row.zatcaStatus]}>
          {t(`invoicing.zatcaStatuses.${row.zatcaStatus}`)}
        </Chip>
      </td>
    </tr>
  );
}
