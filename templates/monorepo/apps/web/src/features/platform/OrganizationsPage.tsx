import { useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { PlatformOrganization } from '@starter/api-types';
import {
  USER_STATUSES,
  activeTone,
  instantDate,
  toUserStatus,
  userStatusQuery,
} from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { OrganizationForm } from './OrganizationForm';

const FILTERS = ['status'] as const;

/**
 * Every organization of the app, for the people who run it: its owners and size, 20 a page with
 * search and a status view; take one on, suspend one (its members are kept out) or open it again.
 */
export function OrganizationsPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const status = toUserStatus(list.filters.status?.[0]);
  const query = {
    page: list.page,
    limit: list.limit,
    search: list.search || undefined,
    ...userStatusQuery(status),
  };
  const q = useQuery({
    queryKey: [...keys.organizations, query],
    queryFn: () => api.platform.organizations.list(query),
    placeholderData: keepPreviousData,
  });
  const [adding, setAdding] = useState(false);
  const [suspending, setSuspending] = useState<PlatformOrganization | null>(null);
  const setActive = useMutation({
    mutationFn: ({ o, isActive }: { o: PlatformOrganization; isActive: boolean }) =>
      api.platform.organizations.update(o.id, { isActive }),
    onSuccess: (o) => {
      void client.invalidateQueries({ queryKey: keys.organizations });
      toast(
        t(o.isActive ? 'platform.organizations.activated' : 'platform.organizations.suspended', {
          name: o.name,
        }),
      );
      setSuspending(null);
    },
  });

  return (
    <>
      <PageHeader
        title={t('platform.organizations.title')}
        subtitle={t('platform.organizations.subtitle')}
        actions={
          can('organizations:create') && (
            <Button icon="plus" onClick={() => setAdding(true)}>
              {t('platform.organizations.add')}
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('platform.organizations.searchPlaceholder')}
        />
        <FilterTabs
          label={t('platform.organizations.filter')}
          value={status}
          options={USER_STATUSES.map((s) => ({
            value: s,
            label: t(`platform.organizations.status.${s}`),
          }))}
          onChange={(s) => list.setFilter('status', s === 'all' ? undefined : s)}
        />
      </div>
      <FormError error={setActive.error} />
      <div className="flex flex-wrap items-start gap-4">
        <Card
          className="min-w-0 flex-[999_1_560px] overflow-hidden"
          aria-label={t('platform.organizations.title')}
        >
          {q.isPending ? (
            <Skeleton rows={6} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState>
              {list.activeFilterCount
                ? t('platform.organizations.noMatch')
                : t('platform.organizations.empty')}
            </EmptyState>
          ) : (
            <>
              <TableBox>
                <table className="t min-w-[680px]">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '30%' }}>
                        {t('platform.organizations.name')}
                      </th>
                      <th scope="col" style={{ width: '26%' }}>
                        {t('platform.organizations.owners')}
                      </th>
                      <th scope="col" style={{ width: '12%' }}>
                        {t('platform.organizations.members')}
                      </th>
                      <th scope="col" style={{ width: '14%' }}>
                        {t('platform.organizations.created')}
                      </th>
                      <th scope="col" style={{ width: '18%' }}>
                        <VisuallyHidden>{t('common.edit')}</VisuallyHidden>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.data.map((o) => (
                      <tr key={o.id}>
                        <th scope="row">
                          <span className="flex flex-col">
                            <span className="flex items-center gap-2 font-semibold">
                              {o.name}
                              <Chip tone={activeTone(o.isActive)}>
                                {t(
                                  o.isActive
                                    ? 'platform.organizations.status.active'
                                    : 'platform.organizations.status.inactive',
                                )}
                              </Chip>
                            </span>
                            {o.crNumber && (
                              <span className="text-[12.5px] font-normal text-faint">
                                <bdi dir="ltr">{o.crNumber}</bdi>
                              </span>
                            )}
                          </span>
                        </th>
                        <td className="text-muted">
                          {o.owners.map((owner) => (
                            <span key={owner.email} className="flex flex-col">
                              <span className="text-ink">{owner.name}</span>
                              <bdi dir="ltr" className="text-[12.5px]">
                                {owner.email}
                              </bdi>
                            </span>
                          ))}
                        </td>
                        <td className="num">{o.membersCount}</td>
                        <td className="text-muted">{instantDate(o.createdAt)}</td>
                        <td>
                          <span className="flex justify-end">
                            {can('organizations:update') &&
                              (o.isActive ? (
                                <Button
                                  variant="secondary"
                                  aria-label={t('platform.organizations.suspendLabel', {
                                    name: o.name,
                                  })}
                                  onClick={() => {
                                    setActive.reset();
                                    setSuspending(o);
                                  }}
                                >
                                  {t('platform.organizations.suspend')}
                                </Button>
                              ) : (
                                <Button
                                  variant="secondary"
                                  aria-label={t('platform.organizations.activateLabel', {
                                    name: o.name,
                                  })}
                                  busy={setActive.isPending && setActive.variables?.o.id === o.id}
                                  onClick={() => setActive.mutate({ o, isActive: true })}
                                >
                                  {t('platform.organizations.activate')}
                                </Button>
                              ))}
                          </span>
                        </td>
                      </tr>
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
        {adding && <OrganizationForm onClose={() => setAdding(false)} />}
      </div>
      <ConfirmDialog
        open={suspending !== null}
        title={t('platform.organizations.suspendDialog.title', { name: suspending?.name ?? '' })}
        text={t('platform.organizations.suspendDialog.text')}
        confirm={t('platform.organizations.suspendDialog.confirm')}
        busy={setActive.isPending}
        error={setActive.error}
        onConfirm={() => suspending && setActive.mutate({ o: suspending, isActive: false })}
        onClose={() => setSuspending(null)}
      />
    </>
  );
}
