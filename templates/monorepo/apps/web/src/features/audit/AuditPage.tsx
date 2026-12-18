import { useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { AuditEntry, AuditQuery } from '@starter/api-types';
import { instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { FilterTabs } from '@/components/Filters';
import { Card, PageHeader, TableBox } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { shownValue } from './values';

const ACTIONS = ['created', 'updated', 'deleted'] as const;
type Action = (typeof ACTIONS)[number];
const SHOWN_CHANGES = 3;
const FILTERS = ['action', 'entityType'] as const;

/** The activity log: who changed what and when, newest first, 20 a page; by action and record. */
export function AuditPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const action = list.filters.action?.[0] as Action | undefined;
  const entityType = list.filters.entityType?.[0];
  const query: AuditQuery = {
    page: list.page,
    limit: list.limit,
    ...(action ? { action } : {}),
    ...(entityType ? { entityType } : {}),
  };
  const q = useQuery({
    queryKey: [...keys.audit, query],
    queryFn: () => api.audit.list(query),
    placeholderData: keepPreviousData,
  });
  const types = useQuery({
    queryKey: [...keys.audit, 'entity-types'],
    queryFn: () => api.audit.entityTypes(),
  });

  return (
    <>
      <PageHeader title={t('audit.title')} subtitle={t('audit.subtitle')} />
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs<'' | Action>
          label={t('audit.actionsLabel')}
          value={action ?? ''}
          options={[
            { value: '', label: t('audit.allActions') },
            ...ACTIONS.map((a) => ({ value: a, label: t(`audit.actions.${a}`) })),
          ]}
          onChange={(v) => list.setFilter('action', v || undefined)}
        />
        <label className="flex items-center gap-2">
          <span className="text-muted">{t('audit.typeLabel')}</span>
          <select
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-3"
            value={entityType ?? ''}
            onChange={(e) => list.setFilter('entityType', e.target.value || undefined)}
          >
            <option value="">{t('audit.allTypes')}</option>
            {(types.data ?? []).map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Card className="overflow-hidden" aria-label={t('audit.title')}>
        {q.isPending ? (
          <Skeleton rows={6} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          <EmptyState>{action || entityType ? t('audit.noMatch') : t('audit.empty')}</EmptyState>
        ) : (
          <>
            <TableBox>
              <table className="t min-w-[720px]">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '18%' }}>
                      {t('audit.when')}
                    </th>
                    <th scope="col" style={{ width: '18%' }}>
                      {t('audit.who')}
                    </th>
                    <th scope="col" style={{ width: '10%' }}>
                      {t('audit.action')}
                    </th>
                    <th scope="col" style={{ width: '18%' }}>
                      {t('audit.record')}
                    </th>
                    <th scope="col">{t('audit.changes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data.data.map((entry) => (
                    <Row key={entry.id} entry={entry} />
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

function Row({ entry }: { entry: AuditEntry }) {
  const { t } = useTranslation();
  const known = (ACTIONS as readonly string[]).includes(entry.action);
  return (
    <tr>
      <td className="num text-muted">{instantDate(entry.at)}</td>
      <th scope="row">{entry.actorName ?? t('audit.system')}</th>
      <td>{known ? t(`audit.actions.${entry.action as Action}`) : entry.action}</td>
      <td>
        <span className="flex flex-col">
          <span className="font-semibold">{entry.entityType}</span>
          <span className="text-[12.5px] text-faint" dir="ltr">
            {entry.description ?? entry.entityId.slice(0, 8)}
          </span>
        </span>
      </td>
      <td>
        {entry.changes.length === 0 ? (
          <span className="text-faint">—</span>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {entry.changes.slice(0, SHOWN_CHANGES).map((c) => (
              <li key={c.field}>
                <span className="font-semibold">{c.field}</span>:{' '}
                <span className="text-muted">{shownValue(c.from)}</span> ← {shownValue(c.to)}
              </li>
            ))}
            {entry.changes.length > SHOWN_CHANGES && (
              <li className="text-faint">
                {t('audit.more', { count: entry.changes.length - SHOWN_CHANGES })}
              </li>
            )}
          </ul>
        )}
      </td>
    </tr>
  );
}
