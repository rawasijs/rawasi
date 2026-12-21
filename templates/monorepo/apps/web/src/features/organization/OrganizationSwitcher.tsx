import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/Field';
import { useActiveOrganization, useSwitchOrganization } from './useOrganization';

/**
 * Which organization the person acts in, for someone in more than one: everything the pages show
 * and change is that organization's. One organization (a one-company app) needs no switcher.
 */
export function OrganizationSwitcher() {
  const { t } = useTranslation();
  const id = useId();
  const { organizations, active } = useActiveOrganization();
  const switchTo = useSwitchOrganization();
  if (organizations.length < 2) return null;
  return (
    <div className="flex flex-col gap-1.5 px-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-nav-muted">
        {t('organization.switcher.label')}
      </label>
      <Select
        id={id}
        value={active?.id ?? ''}
        onChange={(e) => {
          const next = organizations.find((o) => o.id === e.target.value);
          if (next) switchTo(next);
        }}
      >
        {organizations.map((o) => (
          <option key={o.id} value={o.id}>
            {o.isActive ? o.name : `${o.name} ${t('organization.switcher.suspended')}`}
          </option>
        ))}
      </Select>
    </div>
  );
}
