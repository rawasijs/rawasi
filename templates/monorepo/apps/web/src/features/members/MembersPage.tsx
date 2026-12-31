import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { COMMA, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import type { Filter } from '@/components/records/types';
import { useSession } from '@/features/auth/useSession';
import { InvitationsCard } from './InvitationsCard';

/**
 * The organization's people, with their role and teams: each opened to change their role or let
 * them go. The invitations not accepted yet sit under the list.
 */
export function MembersPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const { user: me } = useSession();
  const filters: Filter[] = [];
  if (can('roles:view'))
    filters.push({
      kind: 'lookup',
      key: 'roleId',
      label: t('members.role'),
      all: t('members.allRoles'),
      resource: 'roles',
    });
  if (can('teams:view'))
    filters.push({
      kind: 'lookup',
      key: 'teamId',
      label: t('members.teams'),
      all: t('members.allTeams'),
      resource: 'teams',
    });
  return (
    <>
      <RecordsPage
        resource="members"
        queryKey={keys.members}
        // They leave from their own page: it is more than deleting a row.
        source={{ list: api.members.list }}
        to="/members"
        title={t('members.title')}
        subtitle={t('members.subtitle')}
        actions={
          can('members:create') && (
            <ButtonLink to="/members/invite" icon="mail">
              {t('members.invite')}
            </ButtonLink>
          )
        }
        empty={t('members.empty')}
        icon="user"
        searchPlaceholder={t('members.searchPlaceholder')}
        filters={filters}
        lead={{
          label: t('members.person'),
          title: (m) => m.name,
          mark: (m) => (
            <>
              {m.userId === me?.id && (
                <span className="text-[13px] font-normal text-faint">{t('common.you')}</span>
              )}
              {!m.isActive && <Chip tone="stone">{t('members.suspended')}</Chip>}
            </>
          ),
          note: (m) => <bdi dir="ltr">{m.email}</bdi>,
        }}
        columns={[
          {
            key: 'role',
            label: t('members.role'),
            cell: (m) => (
              <span className="flex flex-wrap gap-1.5">
                <Chip tone={m.role.isOwner ? 'brand' : 'plain'}>{m.role.name}</Chip>
                {m.ownPermissions > 0 && <Chip>{t('access.own')}</Chip>}
              </span>
            ),
          },
          {
            key: 'teams',
            label: t('members.teams'),
            className: 'text-muted',
            cell: (m) => m.teams.map((team) => team.name).join(COMMA) || '—',
          },
          {
            key: 'joined',
            label: t('members.joined'),
            className: 'text-muted',
            cell: (m) => instantDate(m.joinedAt),
          },
        ]}
      />
      <InvitationsCard />
    </>
  );
}
