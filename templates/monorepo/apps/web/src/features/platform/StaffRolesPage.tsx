import { useTranslation } from 'react-i18next';
import { STAFF_ROLES } from '@/features/roles/kinds';
import { RolesView } from '@/features/roles/RolesPage';

/** The roles of the people who run the app: what each may do in it. */
export function StaffRolesPage() {
  const { t } = useTranslation();
  return (
    <RolesView
      kind={STAFF_ROLES}
      title={t('staffRoles.title')}
      subtitle={t('staffRoles.subtitle')}
    />
  );
}
