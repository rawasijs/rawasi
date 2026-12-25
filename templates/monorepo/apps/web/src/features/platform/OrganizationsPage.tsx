import { useTranslation } from 'react-i18next';
import { activeTone, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';

/**
 * Every organization of the app, for the people who run it: its owners and size; take one on, or
 * open one to rename or suspend it.
 */
export function OrganizationsPage() {
  const { t } = useTranslation();
  return (
    <RecordsPage
      resource="organizations"
      queryKey={keys.organizations}
      source={{ list: api.platform.organizations.list }}
      to="/platform/organizations"
      title={t('platform.organizations.title')}
      subtitle={t('platform.organizations.subtitle')}
      add={t('platform.organizations.add')}
      empty={t('platform.organizations.empty')}
      icon="building"
      searchPlaceholder={t('platform.organizations.searchPlaceholder')}
      filters={[
        {
          kind: 'tabs',
          key: 'isActive',
          label: t('platform.organizations.filter'),
          options: [
            { value: 'true', label: t('platform.organizations.status.active') },
            { value: 'false', label: t('platform.organizations.status.inactive') },
          ],
        },
      ]}
      lead={{
        label: t('platform.organizations.name'),
        title: (o) => o.name,
        mark: (o) => (
          <Chip tone={activeTone(o.isActive)}>
            {t(
              o.isActive
                ? 'platform.organizations.status.active'
                : 'platform.organizations.status.inactive',
            )}
          </Chip>
        ),
        note: (o) => o.crNumber && <bdi dir="ltr">{o.crNumber}</bdi>,
      }}
      columns={[
        {
          key: 'owners',
          label: t('platform.organizations.owners'),
          className: 'text-muted',
          cell: (o) =>
            o.owners.map((owner) => (
              <span key={owner.email} className="flex flex-col">
                <span className="text-ink">{owner.name}</span>
                <bdi dir="ltr" className="text-[12.5px]">
                  {owner.email}
                </bdi>
              </span>
            )),
        },
        {
          key: 'members',
          label: t('platform.organizations.members'),
          className: 'num',
          cell: (o) => o.membersCount,
        },
        {
          key: 'created',
          label: t('platform.organizations.created'),
          className: 'text-muted',
          cell: (o) => instantDate(o.createdAt),
        },
      ]}
    />
  );
}
