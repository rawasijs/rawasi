import { useTranslation } from 'react-i18next';
import { COMMA } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { RecordsPage } from '@/components/records/RecordsPage';

/** The organization's teams: how many in each and who leads; each opened to change its people. */
export function TeamsPage() {
  const { t } = useTranslation();
  return (
    <RecordsPage
      resource="teams"
      queryKey={keys.teams}
      source={api.teams}
      to="/teams"
      title={t('teams.title')}
      subtitle={t('teams.subtitle')}
      add={t('teams.add')}
      empty={t('teams.empty')}
      icon="users"
      searchPlaceholder={t('teams.searchPlaceholder')}
      lead={{ label: t('teams.name'), title: (r) => r.name, note: (r) => r.description }}
      columns={[
        {
          key: 'members',
          label: t('teams.people.title'),
          className: 'num',
          cell: (r) => t('teams.members', { count: r.membersCount }),
        },
        {
          key: 'leads',
          label: t('teams.leads'),
          className: 'text-muted',
          cell: (r) => r.leads.map((l) => l.name).join(COMMA) || t('teams.noLeads'),
        },
      ]}
      removeText={t('teams.remove.text')}
    />
  );
}
