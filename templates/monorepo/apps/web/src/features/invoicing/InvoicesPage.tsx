import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { TaxInvoicesQuery, TaxInvoiceSummary } from '@starter/api-types';
import { instantDate, money } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { statusTone, zatcaTone } from './values';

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
          <EmptyState>
            {status || list.search ? t('invoicing.noMatch') : t('invoicing.empty')}
          </EmptyState>
        ) : (
          <>
            <TableBox>
              <table className="t min-w-[760px]">
                <thead>
                  <tr>
                    <th scope="col">{t('invoicing.number')}</th>
                    <th scope="col">{t('invoicing.buyer')}</th>
                    <th scope="col" className="text-end">
                      {t('invoicing.total')} ({t('common.sar')})
                    </th>
                    <th scope="col">{t('invoicing.issuedAt')}</th>
                    <th scope="col">{t('invoicing.status')}</th>
                    <th scope="col">{t('invoicing.zatca')}</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data.data.map((row) => (
                    <Row key={row.id} row={row} />
                  ))}
                </tbody>
              </table>
            </TableBox>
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
    <tr>
      <th scope="row">
        <Link to={`/invoicing/${row.id}`} className="flex flex-col font-semibold">
          <span dir="ltr" className="num text-start">
            {row.number ?? t('invoicing.draftNumber')}
          </span>
          <span className="text-[12.5px] font-normal text-faint">
            {t(`invoicing.kinds.${row.kind}`)} · {t(`invoicing.types.${row.type}`)}
          </span>
        </Link>
      </th>
      <td>{row.buyerName ?? <span className="text-faint">{t('invoicing.noBuyer')}</span>}</td>
      <td className="num text-end">{money(row.grandTotal)}</td>
      <td className="num text-muted">{row.issuedAt ? instantDate(row.issuedAt) : '—'}</td>
      <td>
        <Chip tone={statusTone(row.status)}>{t(`invoicing.statuses.${row.status}`)}</Chip>
      </td>
      <td>
        <Chip tone={zatcaTone[row.zatcaStatus]}>
          {t(`invoicing.zatcaStatuses.${row.zatcaStatus}`)}
        </Chip>
      </td>
    </tr>
  );
}
