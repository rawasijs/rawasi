import { useListState } from '@rawasi/react-hooks';
import { formatDateTime } from '@rawasi/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { AuditEntry, AuditQuery } from '@starter/api-types';
import { THEN, LOCALE } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { FilterTabs } from '@/components/Filters';
import { Card, PageHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { LookupFilter } from '@/components/records/fields';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useBackToSettings } from '@/layout/settings';
import { recordName, shownValue } from './values';

const ACTIONS = ['created', 'updated', 'deleted'] as const;
type Action = (typeof ACTIONS)[number];
const SHOWN_CHANGES = 3;
const FILTERS = ['action', 'entityType'] as const;

/** The activity log: who changed what and when, newest first, 20 a page; by action and record. */
export function AuditPage() {
  const { t } = useTranslation();
  const back = useBackToSettings();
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

  return (
    <>
      <PageHeader back={back} title={t('audit.title')} subtitle={t('audit.subtitle')} />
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
        <LookupFilter
          label={t('audit.typeLabel')}
          all={t('audit.allTypes')}
          resource="audit/entity-types"
          read={api.audit.entityTypes}
          value={entityType}
          onChange={(type) => list.setFilter('entityType', type)}
        />
      </div>
      <Card className="overflow-hidden" aria-label={t('audit.title')}>
        {q.isPending ? (
          <Skeleton rows={6} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          <EmptyState icon="history">
            {action || entityType ? t('audit.noMatch') : t('audit.empty')}
          </EmptyState>
        ) : (
          <>
            <div className="relative md:overflow-x-auto">
              <table role="table" className="t records">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col" style={{ width: '18%' }}>
                      {t('audit.who')}
                    </th>
                    <th role="columnheader" scope="col" style={{ width: '10%' }}>
                      {t('audit.action')}
                    </th>
                    <th role="columnheader" scope="col" style={{ width: '18%' }}>
                      {t('audit.record')}
                    </th>
                    <th role="columnheader" scope="col">
                      {t('audit.changes')}
                    </th>
                    <th role="columnheader" scope="col" style={{ width: '18%' }}>
                      {t('audit.when')}
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {q.data.data.map((entry) => (
                    <Row key={entry.id} entry={entry} />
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

function Row({ entry }: { entry: AuditEntry }) {
  const { t } = useTranslation();
  const known = (ACTIONS as readonly string[]).includes(entry.action);
  return (
    <tr role="row">
      <th role="rowheader" scope="row">
        {entry.actorName ?? t('audit.system')}
        {/* rawasi:feature connections */}
        {entry.via && (
          <span className="block text-[12.5px] font-normal text-faint">
            {t('audit.via', { name: entry.via })}
          </span>
        )}
        {/* rawasi:end connections */}
      </th>
      <td role="cell" data-phone="label" data-label={t('audit.action')}>
        {known ? t(`audit.actions.${entry.action as Action}`) : entry.action}
      </td>
      <td role="cell" data-phone="label" data-label={t('audit.record')}>
        <span className="flex flex-col">
          <span className="font-semibold">{entry.entityLabel}</span>
          <bdi className="self-start text-[12.5px] text-faint">
            {recordName(entry) ?? entry.entityId.slice(0, 8)}
          </bdi>
        </span>
      </td>
      <td role="cell" data-phone="label" data-label={t('audit.changes')}>
        {entry.changes.length === 0 ? (
          <span className="text-faint">—</span>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {entry.changes.slice(0, SHOWN_CHANGES).map((c) => (
              <li key={c.field}>
                <span className="font-semibold">{c.field}</span>:{' '}
                <span className="text-muted">{shownValue(c.from)}</span>
                {THEN}
                {shownValue(c.to)}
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
      <td role="cell" data-phone="label" data-label={t('audit.when')} className="num text-muted">
        {formatDateTime(entry.at, LOCALE)}
      </td>
    </tr>
  );
}
