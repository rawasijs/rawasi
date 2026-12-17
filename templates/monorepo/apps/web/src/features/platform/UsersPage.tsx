import { useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { User } from '@starter/api-types';
import {
  USER_STATUSES,
  activeTone,
  instantDate,
  toUserStatus,
  userStatusQuery,
} from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useSession } from '@/features/auth/useSession';
import { UserForm } from './UserForm';

const FILTERS = ['status'] as const;

/**
 * Every account of the app, for the people who run it: search, a status view, 20 a page; add,
 * change (their staff role too), delete.
 */
export function UsersPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const { user: me } = useSession();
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
    queryKey: [...keys.users, query],
    queryFn: () => api.platform.users.list(query),
    placeholderData: keepPreviousData,
  });
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [removing, setRemoving] = useState<User | null>(null);
  const remove = useMutation({
    mutationFn: (u: User) => api.platform.users.remove(u.id),
    onSuccess: (_, u) => {
      void client.invalidateQueries({ queryKey: keys.users });
      void client.invalidateQueries({ queryKey: keys.staffRoles });
      toast(t('users.remove.done', { name: u.name }));
      setRemoving(null);
    },
  });

  return (
    <>
      <PageHeader
        title={t('users.title')}
        subtitle={t('users.subtitle')}
        actions={
          can('users:create') && (
            <Button icon="plus" onClick={() => setEditing('new')}>
              {t('users.add')}
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('users.searchPlaceholder')}
        />
        <FilterTabs
          label={t('users.filter')}
          value={status}
          options={USER_STATUSES.map((s) => ({ value: s, label: t(`users.status.${s}`) }))}
          onChange={(s) => list.setFilter('status', s === 'all' ? undefined : s)}
        />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <Card className="min-w-0 flex-[999_1_560px] overflow-hidden" aria-label={t('users.title')}>
          {q.isPending ? (
            <Skeleton rows={6} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState>
              {list.activeFilterCount ? t('users.noMatch') : t('users.empty')}
            </EmptyState>
          ) : (
            <>
              <TableBox>
                <table className="t min-w-[760px]">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '30%' }}>
                        {t('users.person')}
                      </th>
                      <th scope="col" style={{ width: '16%' }}>
                        {t('users.role')}
                      </th>
                      {/* rawasi:feature organizations */}
                      <th scope="col" style={{ width: '18%' }}>
                        {t('users.organizations')}
                      </th>
                      {/* rawasi:end organizations */}
                      <th scope="col" style={{ width: '12%' }}>
                        {t('users.state')}
                      </th>
                      <th scope="col" style={{ width: '14%' }}>
                        {t('users.lastLogin')}
                      </th>
                      <th scope="col" style={{ width: '10%' }}>
                        <VisuallyHidden>{t('common.edit')}</VisuallyHidden>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.data.map((u) => (
                      <tr key={u.id}>
                        <th scope="row">
                          <span className="flex flex-col">
                            <span className="font-semibold">
                              {u.name}{' '}
                              {u.id === me?.id && (
                                <span className="font-normal text-faint">{t('common.you')}</span>
                              )}{' '}
                              {u.twoFactor && <Chip tone="plain">{t('users.twoFactor')}</Chip>}{' '}
                              {u.isAdmin && <Chip tone="brand">{t('users.admin')}</Chip>}
                            </span>
                            <span className="text-[12.5px] font-normal text-faint">
                              <bdi dir="ltr">{u.email}</bdi>
                            </span>
                          </span>
                        </th>
                        <td>{u.staffRole?.name ?? t('users.noRole')}</td>
                        {/* rawasi:feature organizations */}
                        <td className="text-muted">
                          {u.organizations.map((o) => o.name).join('، ') ||
                            t('users.noOrganizations')}
                        </td>
                        {/* rawasi:end organizations */}
                        <td>
                          <Chip tone={activeTone(u.isActive)}>
                            {t(u.isActive ? 'users.status.active' : 'users.status.inactive')}
                          </Chip>
                        </td>
                        <td className="text-muted">
                          {u.lastLoginAt ? instantDate(u.lastLoginAt) : t('users.never')}
                        </td>
                        <td>
                          <span
                            className="flex justify-end gap-1.5"
                            role="group"
                            aria-label={t('users.actions', { name: u.name })}
                          >
                            {can('users:update') && (
                              <IconButton
                                icon="edit"
                                label={`${t('common.edit')} ${u.name}`}
                                onClick={() => setEditing(u)}
                              />
                            )}
                            {can('users:delete') && u.id !== me?.id && (
                              <IconButton
                                icon="trash"
                                tone="danger"
                                label={`${t('common.delete')} ${u.name}`}
                                onClick={() => {
                                  remove.reset();
                                  setRemoving(u);
                                }}
                              />
                            )}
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
        {editing && (
          <UserForm
            // A new key per person: the fields start again from the one being edited.
            key={editing === 'new' ? 'new' : editing.id}
            user={editing === 'new' ? undefined : editing}
            onClose={() => setEditing(null)}
          />
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={t('users.remove.title', { name: removing?.name ?? '' })}
        text={t('users.remove.text')}
        confirm={t('users.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
