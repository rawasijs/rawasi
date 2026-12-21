import { useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { Member } from '@starter/api-types';
import { instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useSession } from '@/features/auth/useSession';
import { InvitationsCard } from './InvitationsCard';
import { InviteForm } from './InviteForm';
import { MemberRoleForm } from './MemberRoleForm';

/**
 * The organization's people: their role and teams, 20 a page with search; invite someone,
 * change a role, let someone go. The invitations not accepted yet sit under the list.
 */
export function MembersPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const { user: me } = useSession();
  const toast = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
  });
  const query = { page: list.page, limit: list.limit, search: list.search || undefined };
  const q = useQuery({
    queryKey: [...keys.members, query],
    queryFn: () => api.members.list(query),
    placeholderData: keepPreviousData,
  });
  const [changing, setChanging] = useState<Member | null>(null);
  // Inviting is in the address (`?invite=1`): the home page and the search open it.
  const editing = params.has('invite') && can('members:create') ? 'invite' : changing;
  const setEditing = (next: Member | 'invite' | null) => {
    setChanging(next === 'invite' ? null : next);
    setParams(
      (now) => {
        if (next === 'invite') now.set('invite', '1');
        else now.delete('invite');
        return now;
      },
      { replace: true },
    );
  };
  const [removing, setRemoving] = useState<Member | null>(null);
  const remove = useMutation({
    mutationFn: (m: Member) => api.members.remove(m.id),
    onSuccess: (_, m) => {
      void client.invalidateQueries({ queryKey: keys.members });
      void client.invalidateQueries({ queryKey: keys.roles });
      void client.invalidateQueries({ queryKey: keys.teams });
      toast(t('members.remove.done', { name: m.name }));
      setRemoving(null);
    },
  });

  return (
    <>
      <PageHeader
        title={t('members.title')}
        subtitle={t('members.subtitle')}
        actions={
          can('members:create') && (
            <Button icon="mail" onClick={() => setEditing('invite')}>
              {t('members.invite')}
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('members.searchPlaceholder')}
        />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <Card className="overflow-hidden" aria-label={t('members.title')}>
            {q.isPending ? (
              <Skeleton rows={6} />
            ) : q.isError ? (
              <ErrorState error={q.error} onRetry={() => void q.refetch()} />
            ) : q.data.data.length === 0 ? (
              <EmptyState>{list.search ? t('members.noMatch') : t('members.empty')}</EmptyState>
            ) : (
              <>
                <TableBox>
                  <table className="t min-w-[640px]">
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: '36%' }}>
                          {t('members.person')}
                        </th>
                        <th scope="col" style={{ width: '18%' }}>
                          {t('members.role')}
                        </th>
                        <th scope="col" style={{ width: '20%' }}>
                          {t('members.teams')}
                        </th>
                        <th scope="col" style={{ width: '14%' }}>
                          {t('members.joined')}
                        </th>
                        <th scope="col" style={{ width: '12%' }}>
                          <VisuallyHidden>{t('common.edit')}</VisuallyHidden>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {q.data.data.map((m) => {
                        const self = m.userId === me?.id;
                        return (
                          <tr key={m.id}>
                            <th scope="row">
                              <span className="flex flex-col">
                                <span className="font-semibold">
                                  {m.name}{' '}
                                  {self && (
                                    <span className="font-normal text-faint">
                                      {t('common.you')}
                                    </span>
                                  )}{' '}
                                  {!m.isActive && (
                                    <Chip tone="stone">{t('members.suspended')}</Chip>
                                  )}
                                </span>
                                <span className="text-[12.5px] font-normal text-faint">
                                  <bdi dir="ltr">{m.email}</bdi>
                                </span>
                              </span>
                            </th>
                            <td>
                              <Chip tone={m.role.isOwner ? 'brand' : 'plain'}>{m.role.name}</Chip>
                            </td>
                            <td className="text-muted">
                              {m.teams.map((team) => team.name).join('، ') || '—'}
                            </td>
                            <td className="text-muted">{instantDate(m.joinedAt)}</td>
                            <td>
                              <span
                                className="flex justify-end gap-1.5"
                                role="group"
                                aria-label={t('members.actions', { name: m.name })}
                              >
                                {can('members:update') && !self && (
                                  <IconButton
                                    icon="roles"
                                    label={t('members.changeRoleLabel', { name: m.name })}
                                    onClick={() => setEditing(m)}
                                  />
                                )}
                                {can('members:delete') && !self && (
                                  <IconButton
                                    icon="trash"
                                    tone="danger"
                                    label={t('members.remove.label', { name: m.name })}
                                    onClick={() => {
                                      remove.reset();
                                      setRemoving(m);
                                    }}
                                  />
                                )}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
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
          <InvitationsCard />
        </div>
        {editing === 'invite' ? (
          <InviteForm onClose={() => setEditing(null)} />
        ) : (
          editing && (
            <MemberRoleForm key={editing.id} member={editing} onClose={() => setEditing(null)} />
          )
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={t('members.remove.title', { name: removing?.name ?? '' })}
        text={t('members.remove.text')}
        confirm={t('members.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
