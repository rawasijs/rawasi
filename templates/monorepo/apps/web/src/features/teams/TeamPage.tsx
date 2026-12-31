import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { Team } from '@starter/api-types';
import { COMMA } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { checkWith } from '@/components/records/checkWith';
import { TextField } from '@/components/records/fields';
import {
  AboutCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { TeamMembers } from './TeamMembers';

const start = (r: Team | undefined) => ({ name: r?.name ?? '', description: r?.description ?? '' });
const check = checkWith(
  z.object({
    name: z.string().trim().min(2, 'users.form.shortName'),
    description: z.string().trim(),
  }),
);
/** A team shows beside its people too. */
const ALSO = [keys.members];

/** One of the organization's teams: its name, what it is for, and who is in it. */
export function TeamPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.teams}
      read={api.teams.get}
      back={{ to: '/teams', label: t('teams.title') }}
    >
      {(team, back) => <TeamRecord team={team} back={back} />}
    </OpenRecord>
  );
}

function TeamRecord({ team, back }: { team: Team | undefined; back: ListLink }) {
  const { t } = useTranslation();
  const form = useRecord({
    row: team,
    start,
    check,
    create: api.teams.create,
    update: api.teams.update,
    queryKey: keys.teams,
    also: ALSO,
  });
  return (
    <RecordPage
      resource="teams"
      queryKey={keys.teams}
      also={ALSO}
      row={team}
      form={form}
      back={back}
      title={team?.name ?? t('teams.add')}
      subtitle={team ? undefined : t('teams.form.text')}
      submit={t('teams.form.submit')}
      remove={
        team && {
          run: () => api.teams.remove(team.id),
          title: t('teams.remove.title', { name: team.name }),
          text: t('teams.remove.text'),
          done: t('teams.remove.done', { name: team.name }),
        }
      }
      after={team && <TeamMembers team={team} />}
      aside={
        team && (
          <AboutCard
            row={team}
            facts={[
              [t('teams.people.title'), t('teams.members', { count: team.membersCount })],
              [t('teams.leads'), team.leads.map((l) => l.name).join(COMMA) || t('teams.noLeads')],
            ]}
          />
        )
      }
    >
      <FormSection title={t('records.details')}>
        <TextField form={form} name="name" label={t('teams.form.name')} />
        <TextField
          form={form}
          name="description"
          label={t('teams.form.description')}
          optional
          maxLength={300}
        />
      </FormSection>
    </RecordPage>
  );
}
