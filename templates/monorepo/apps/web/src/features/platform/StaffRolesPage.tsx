import { useTranslation } from 'react-i18next';
import { STAFF_ROLES } from '@/features/roles/kinds';
import { RoleView } from '@/features/roles/RolePage';
import { RolesView } from '@/features/roles/RolesPage';
import { useBackToSettings } from '@/layout/settings';

/** The roles of the people who run the app: what each may do in it. */
export function StaffRolesPage() {
  const { t } = useTranslation();
  return (
    <RolesView
      kind={STAFF_ROLES}
      title={t('staffRoles.title')}
      subtitle={t('staffRoles.subtitle')}
      back={useBackToSettings()}
    />
  );
}

/** One of them. */
export function StaffRolePage() {
  const { t } = useTranslation();
  return <RoleView kind={STAFF_ROLES} title={t('staffRoles.title')} />;
}
