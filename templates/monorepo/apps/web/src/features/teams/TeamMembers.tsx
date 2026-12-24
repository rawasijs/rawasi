import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Member, Team, TeamMember } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Combobox } from '@/components/Combobox';
import { Card, CardHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';

const LIMIT = 10;

/** Who is in a team, and its leads: add one of the organization's members, lead, take out. */
export function TeamMembers({ team }: { team: Team }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const query = { page, limit: LIMIT };
  const q = useQuery({
    queryKey: [...keys.teams, team.id, 'members', query],
    queryFn: () => api.teams.members(team.id, query),
    placeholderData: keepPreviousData,
  });
  const [picked, setPicked] = useState<Member | null>(null);
  const [asLead, setAsLead] = useState(false);
  // A change shows in the team's members, its row (counts, leads) and the people's teams.
  const changed = () => {
    void client.invalidateQueries({ queryKey: keys.teams });
    void client.invalidateQueries({ queryKey: keys.members });
  };
  const add = useMutation({
    mutationFn: (m: Member) => api.teams.addMember(team.id, { membershipId: m.id, isLead: asLead }),
    onSuccess: (m) => {
      changed();
      toast(t('teams.people.added', { name: m.name }));
      setPicked(null);
      setAsLead(false);
    },
  });
  const lead = useMutation({
    mutationFn: (m: TeamMember) =>
      api.teams.updateMember(team.id, m.membershipId, { isLead: !m.isLead }),
    onSuccess: changed,
  });
  const remove = useMutation({
    mutationFn: (m: TeamMember) => api.teams.removeMember(team.id, m.membershipId),
    onSuccess: (_, m) => {
      changed();
      toast(t('teams.people.removed', { name: m.name }));
    },
  });
  const canChange = can('teams:update');

  return (
    <Card aria-labelledby="team-people" className="min-w-0 overflow-hidden">
      <CardHeader id="team-people" title={t('teams.people.title')} />
      {canChange && (
        <form
          noValidate
          className="flex flex-wrap items-end gap-3 border-t border-line-soft px-4 py-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (picked) add.mutate(picked);
          }}
        >
          <div className="min-w-[240px] flex-1 sm:max-w-[420px]">
            <Combobox<Member>
              label={t('teams.people.add')}
              value={picked?.id ?? null}
              valueLabel={picked?.name}
              placeholder={t('teams.people.pick')}
              searchPlaceholder={t('teams.people.search')}
              onChange={setPicked}
              // The members list, not their picker: a team holds memberships, not people.
              fetchPage={(p) =>
                api.members.list({ page: p.page, limit: p.limit, search: p.search })
              }
              getId={(m) => m.id}
              render={(m) => ({ primary: m.name, secondary: <bdi dir="ltr">{m.email}</bdi> })}
            />
          </div>
          <label className="flex min-h-11 items-center gap-2.5 text-[13.5px]">
            <input
              type="checkbox"
              className="size-4 accent-brand"
              checked={asLead}
              onChange={(e) => setAsLead(e.target.checked)}
            />
            {t('teams.people.asLead')}
          </label>
          <Button
            type="submit"
            variant="secondary"
            icon="plus"
            busy={add.isPending}
            disabled={!picked}
          >
            {t('teams.people.add')}
          </Button>
        </form>
      )}
      <div className="px-4 pb-3 empty:hidden">
        <FormError error={add.error ?? lead.error ?? remove.error} />
      </div>
      {q.isPending ? (
        <Skeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState icon="users">{t('teams.people.empty')}</EmptyState>
      ) : (
        <>
          <ul className="flex flex-col">
            {q.data.data.map((m) => (
              <li
                key={m.membershipId}
                className="flex flex-wrap items-center gap-2.5 border-t border-line-soft px-4 py-2.5"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2 font-semibold">
                    {m.name}
                    {m.isLead && <Chip tone="brand">{t('teams.people.lead')}</Chip>}
                  </span>
                  <span className="text-[12.5px] text-faint">
                    <bdi dir="ltr">{m.email}</bdi>
                  </span>
                </span>
                {canChange && (
                  <span className="flex gap-1.5">
                    <Button
                      variant="secondary"
                      aria-label={t(
                        m.isLead ? 'teams.people.unleadLabel' : 'teams.people.leadLabel',
                        {
                          name: m.name,
                        },
                      )}
                      busy={lead.isPending && lead.variables?.membershipId === m.membershipId}
                      onClick={() => lead.mutate(m)}
                    >
                      {t(m.isLead ? 'teams.people.unlead' : 'teams.people.makeLead')}
                    </Button>
                    <IconButton
                      icon="trash"
                      tone="danger"
                      label={t('teams.people.remove', { name: m.name })}
                      onClick={() => remove.mutate(m)}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={page} limit={LIMIT} total={q.data.meta.total} onPage={setPage} />
        </>
      )}
    </Card>
  );
}
