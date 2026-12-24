import { useTranslation } from 'react-i18next';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import type { RoleKind } from './kinds';
// rawasi:feature organizations
import { ORGANIZATION_ROLES } from './kinds';

/** The organization's own roles, which its people edit: the owner's stays as it is. */
export function RolesPage() {
  const { t } = useTranslation();
  return (
    <RolesView kind={ORGANIZATION_ROLES} title={t('roles.title')} subtitle={t('roles.subtitle')} />
  );
}
// rawasi:end organizations

/** What each role of a kind may do, and how many hold it (an owner's is never deleted). */
export function RolesView({
  kind,
  title,
  subtitle,
  back,
}: {
  kind: RoleKind;
  title: string;
  subtitle: string;
  back?: { to: string; label: string };
}) {
  const { t } = useTranslation();
  return (
    <RecordsPage
      resource={kind.resource}
      queryKey={kind.queryKey}
      source={kind}
      to={kind.to}
      title={title}
      subtitle={subtitle}
      back={back}
      add={t('roles.add')}
      empty={t('roles.empty')}
      icon="roles"
      searchPlaceholder={t('roles.searchPlaceholder')}
      lead={{
        label: t('roles.form.name'),
        title: (r) => r.name,
        mark: (r) => (
          <>
            {r.isOwner && <Chip tone="brand">{t('roles.owner')}</Chip>}
            {r.isDefault && <Chip>{t('roles.default')}</Chip>}
          </>
        ),
        note: (r) => r.description,
      }}
      columns={[
        {
          key: 'permissions',
          label: t('roles.form.permissions'),
          className: 'num',
          cell: (r) =>
            r.isOwner
              ? t('roles.ownerKeys')
              : t('roles.permissions', { count: r.permissions.length }),
        },
        {
          key: 'holders',
          label: t('roles.holdersTitle'),
          className: 'num text-muted',
          cell: (r) => t('roles.holders', { count: r.holders }),
        },
      ]}
      removable={(r) => !r.isOwner && r.holders === 0}
      removeText={t('roles.remove.text')}
    />
  );
}
