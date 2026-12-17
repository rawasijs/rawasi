import { useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { Team } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { TeamForm } from './TeamForm';
import { TeamMembersPanel } from './TeamMembersPanel';

/** The organization's teams: how many in each and who leads, 20 a page; add, change, delete. */
export function TeamsPage() {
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
    queryKey: [...keys.teams, query],
    queryFn: () => api.teams.list(query),
    placeholderData: keepPreviousData,
  });
  const [open, setOpen] = useState<
    { kind: 'form'; team?: Team } | { kind: 'members'; team: Team } | null
  >(null);
  const [removing, setRemoving] = useState<Team | null>(null);
  const remove = useMutation({
    mutationFn: (team: Team) => api.teams.remove(team.id),
    onSuccess: (_, team) => {
      void client.invalidateQueries({ queryKey: keys.teams });
      void client.invalidateQueries({ queryKey: keys.members });
      toast(t('teams.remove.done', { name: team.name }));
      setRemoving(null);
      setOpen(null);
    },
  });

  return (
    <>
      <PageHeader
        title={t('teams.title')}
        subtitle={t('teams.subtitle')}
        actions={
          can('teams:create') && (
            <Button icon="plus" onClick={() => setOpen({ kind: 'form' })}>
              {t('teams.add')}
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('teams.searchPlaceholder')}
        />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <Card className="min-w-0 flex-[999_1_560px] overflow-hidden" aria-label={t('teams.title')}>
          {q.isPending ? (
            <Skeleton rows={4} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState>{list.search ? t('teams.noMatch') : t('teams.empty')}</EmptyState>
          ) : (
            <>
              <TableBox>
                <table className="t min-w-[600px]">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '38%' }}>
                        {t('teams.name')}
                      </th>
                      <th scope="col" style={{ width: '18%' }}>
                        {t('teams.open')}
                      </th>
                      <th scope="col" style={{ width: '26%' }}>
                        {t('teams.leads')}
                      </th>
                      <th scope="col" style={{ width: '18%' }}>
                        <VisuallyHidden>{t('common.edit')}</VisuallyHidden>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.data.map((team) => (
                      <tr key={team.id}>
                        <th scope="row">
                          <span className="flex flex-col">
                            <span className="font-semibold">{team.name}</span>
                            {team.description && (
                              <span className="text-[12.5px] font-normal text-faint">
                                {team.description}
                              </span>
                            )}
                          </span>
                        </th>
                        <td className="num">{t('teams.members', { count: team.membersCount })}</td>
                        <td className="text-muted">
                          {team.leads.map((l) => l.name).join('، ') || t('teams.noLeads')}
                        </td>
                        <td>
                          <span className="flex justify-end gap-1.5">
                            <IconButton
                              icon="users"
                              label={t('teams.openLabel', { name: team.name })}
                              onClick={() => setOpen({ kind: 'members', team })}
                            />
                            {can('teams:update') && (
                              <IconButton
                                icon="edit"
                                label={`${t('common.edit')} ${team.name}`}
                                onClick={() => setOpen({ kind: 'form', team })}
                              />
                            )}
                            {can('teams:delete') && (
                              <IconButton
                                icon="trash"
                                tone="danger"
                                label={`${t('common.delete')} ${team.name}`}
                                onClick={() => {
                                  remove.reset();
                                  setRemoving(team);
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
        {open?.kind === 'form' && (
          <TeamForm key={open.team?.id ?? 'new'} team={open.team} onClose={() => setOpen(null)} />
        )}
        {open?.kind === 'members' && (
          <TeamMembersPanel key={open.team.id} team={open.team} onClose={() => setOpen(null)} />
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={t('teams.remove.title', { name: removing?.name ?? '' })}
        text={t('teams.remove.text')}
        confirm={t('teams.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
