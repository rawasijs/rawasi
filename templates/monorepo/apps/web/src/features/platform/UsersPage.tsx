import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import type { User } from '@starter/api-types';
import { activeTone, instantDate } from '@starter/shared';
// rawasi:feature organizations
import { COMMA } from '@starter/shared';
// rawasi:end organizations
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import type { Column, Filter } from '@/components/records/types';
import { useSession } from '@/features/auth/useSession';
import { useBackToSettings } from '@/layout/settings';

/** Every account of the app, for the people who run it: add one, or open one to change it. */
export function UsersPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const { user: me } = useSession();
  const filters: Filter[] = [
    {
      kind: 'tabs',
      key: 'isActive',
      label: t('users.filter'),
      options: [
        { value: 'true', label: t('users.status.active') },
        { value: 'false', label: t('users.status.inactive') },
      ],
    },
  ];
  if (can('staff-roles:view'))
    filters.push({
      kind: 'lookup',
      key: 'staffRoleId',
      label: t('users.role'),
      all: t('users.allRoles'),
      resource: 'platform/roles',
    });
  const columns: Column<User>[] = [
    { key: 'role', label: t('users.role'), cell: (u) => u.staffRole?.name ?? t('users.noRole') },
    // rawasi:feature organizations
    {
      key: 'organizations',
      label: t('users.organizations'),
      className: 'text-muted',
      cell: (u) => u.organizations.map((o) => o.name).join(COMMA) || t('users.noOrganizations'),
    },
    // rawasi:end organizations
    {
      key: 'state',
      label: t('users.state'),
      cell: (u) => (
        <Chip tone={activeTone(u.isActive)}>
          {t(u.isActive ? 'users.status.active' : 'users.status.inactive')}
        </Chip>
      ),
    },
    {
      key: 'lastLogin',
      label: t('users.lastLogin'),
      className: 'text-muted',
      cell: (u) => (u.lastLoginAt ? instantDate(u.lastLoginAt) : t('users.never')),
    },
  ];
  return (
    <RecordsPage
      resource="users"
      queryKey={keys.users}
      source={api.platform.users}
      to="/platform/users"
      title={t('users.title')}
      subtitle={t('users.subtitle')}
      back={useBackToSettings()}
      add={t('users.add')}
      empty={t('users.empty')}
      icon="user"
      searchPlaceholder={t('users.searchPlaceholder')}
      filters={filters}
      lead={{
        label: t('users.person'),
        title: (u) => u.name,
        mark: (u) => (
          <>
            {u.id === me?.id && (
              <span className="text-[13px] font-normal text-faint">{t('common.you')}</span>
            )}
            {u.twoFactor && <Chip>{t('users.twoFactor')}</Chip>}
            {u.isAdmin && <Chip tone="brand">{t('users.admin')}</Chip>}
            {!u.isAdmin && u.ownPermissions > 0 && <Chip>{t('access.own')}</Chip>}
          </>
        ),
        note: (u) => <bdi dir="ltr">{u.email}</bdi>,
      }}
      columns={columns}
      removable={(u) => u.id !== me?.id}
      removeText={t('users.remove.text')}
    />
  );
}
