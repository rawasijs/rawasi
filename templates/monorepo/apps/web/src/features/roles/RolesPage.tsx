import { useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import type { RoleKind, RoleRow } from './kinds';
// rawasi:feature organizations
import { ORGANIZATION_ROLES } from './kinds';
// rawasi:end organizations
import { RoleForm } from './RoleForm';
// rawasi:feature organizations

/** The organization's own roles, which its people edit: the owner's stays as it is. */
export function RolesPage() {
  const { t } = useTranslation();
  return (
    <RolesView kind={ORGANIZATION_ROLES} title={t('roles.title')} subtitle={t('roles.subtitle')} />
  );
}
// rawasi:end organizations

/**
 * What each role of a kind may do, and how many hold it: search, 20 a page; add, change, delete
 * (an organization's owner role is neither changed nor deleted).
 */
export function RolesView({
  kind,
  title,
  subtitle,
}: {
  kind: RoleKind;
  title: string;
  subtitle: string;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
  });
  const query = { page: list.page, limit: list.limit, search: list.search || undefined };
  const q = useQuery({
    queryKey: [...kind.listKey, query],
    queryFn: () => kind.list(query),
    placeholderData: keepPreviousData,
  });
  const [editing, setEditing] = useState<RoleRow | 'new' | null>(null);
  const [removing, setRemoving] = useState<RoleRow | null>(null);
  const remove = useMutation({
    mutationFn: (r: RoleRow) => kind.remove(r.id),
    onSuccess: (_, r) => {
      void client.invalidateQueries({ queryKey: kind.listKey });
      toast(t('roles.remove.done', { name: r.name }));
      setRemoving(null);
    },
  });

  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          can(`${kind.resource}:create`) && (
            <Button icon="plus" onClick={() => setEditing('new')}>
              {t('roles.add')}
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('roles.searchPlaceholder')}
        />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <Card className="min-w-0 flex-[999_1_560px] overflow-hidden" aria-label={title}>
          {q.isPending ? (
            <Skeleton rows={4} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState>{list.search ? t('roles.noMatch') : t('roles.empty')}</EmptyState>
          ) : (
            <>
              <TableBox>
                <table className="t min-w-[600px]">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '44%' }}>
                        {t('roles.form.name')}
                      </th>
                      <th scope="col" style={{ width: '22%' }}>
                        {t('roles.form.permissions')}
                      </th>
                      <th scope="col" style={{ width: '22%' }}>
                        {t('roles.holdersTitle')}
                      </th>
                      <th scope="col" style={{ width: '12%' }}>
                        <VisuallyHidden>{t('common.edit')}</VisuallyHidden>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.data.map((r) => (
                      <tr key={r.id}>
                        <th scope="row">
                          <span className="flex flex-col">
                            <span className="flex items-center gap-2 font-semibold">
                              {r.name}
                              {r.isOwner && <Chip tone="brand">{t('roles.owner')}</Chip>}
                              {r.isDefault && <Chip>{t('roles.default')}</Chip>}
                            </span>
                            {r.description && (
                              <span className="text-[12.5px] font-normal text-faint">
                                {r.description}
                              </span>
                            )}
                          </span>
                        </th>
                        <td className="num">
                          {r.isOwner
                            ? t('roles.ownerKeys')
                            : t('roles.permissions', { count: r.permissions.length })}
                        </td>
                        <td className="num text-muted">
                          {t('roles.holders', { count: r.holders })}
                        </td>
                        <td>
                          <span className="flex justify-end gap-1.5">
                            {can(`${kind.resource}:update`) && !r.isOwner && (
                              <IconButton
                                icon="edit"
                                label={`${t('common.edit')} ${r.name}`}
                                onClick={() => setEditing(r)}
                              />
                            )}
                            {can(`${kind.resource}:delete`) && !r.isOwner && (
                              <IconButton
                                icon="trash"
                                tone="danger"
                                label={`${t('common.delete')} ${r.name}`}
                                onClick={() => {
                                  remove.reset();
                                  setRemoving(r);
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
          <RoleForm
            key={editing === 'new' ? 'new' : editing.id}
            kind={kind}
            role={editing === 'new' ? undefined : editing}
            onClose={() => setEditing(null)}
          />
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={t('roles.remove.title', { name: removing?.name ?? '' })}
        text={t('roles.remove.text')}
        confirm={t('roles.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
