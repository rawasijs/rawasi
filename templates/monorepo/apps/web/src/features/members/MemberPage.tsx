import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Member } from '@starter/api-types';
import { instantDate, mobile } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { Facts } from '@/components/Facts';
import { LookupField } from '@/components/records/fields';
import { AccessCard } from '@/features/roles/AccessCard';
import {
  AsideCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { useSession } from '@/features/auth/useSession';

/** One of the organization's people: their role, their teams, and letting them go. */
export function MemberPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.members}
      read={api.members.get}
      back={{ to: '/members', label: t('members.title') }}
    >
      {(member, back) => member && <MemberRecord member={member} back={back} />}
    </OpenRecord>
  );
}

const start = (m: Member | undefined) => ({ roleId: m?.role.id ?? '' });
/** Where a change of a person shows: how many hold a role, how many are in a team. */
const ALSO = [keys.roles, keys.teams];

function MemberRecord({ member, back }: { member: Member; back: ListLink }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const { user: me } = useSession();
  // Nobody changes their own role, or lets themselves go here (the API refuses it too).
  const self = member.userId === me?.id;
  const form = useRecord({
    row: member,
    start,
    check: (values) => ({ body: values, errors: {} }),
    // The API keeps one owner at least, and leaves owners to owners.
    update: api.members.changeRole,
    queryKey: keys.members,
    also: ALSO,
    saved: (m) => t('members.roleForm.saved', { name: m.name, role: m.role.name }),
  });
  return (
    <RecordPage
      resource="members"
      queryKey={keys.members}
      also={ALSO}
      row={member}
      form={form}
      editable={!self && can('roles:view')}
      back={back}
      title={member.name}
      mark={
        <>
          {self && <span className="text-sm font-normal text-faint">{t('common.you')}</span>}
          <Chip tone={member.role.isOwner ? 'brand' : 'plain'}>{member.role.name}</Chip>
          {!member.isActive && <Chip tone="stone">{t('members.suspended')}</Chip>}
        </>
      }
      remove={
        !self && {
          run: () => api.members.remove(member.id),
          label: t('members.remove.label', { name: member.name }),
          title: t('members.remove.title', { name: member.name }),
          text: t('members.remove.text'),
          confirm: t('members.remove.confirm'),
          done: t('members.remove.done', { name: member.name }),
        }
      }
      aside={
        <>
          <AccessCard
            to={`/members/${member.id}/permissions`}
            own={member.ownPermissions}
            everything={member.role.isOwner}
            editable={!self && can('members:update')}
          />
          <AsideCard title={t('records.about')}>
            <Facts
              facts={[
                [
                  t('members.email'),
                  <a key="email" href={`mailto:${member.email}`} className="text-brand">
                    <bdi dir="ltr">{member.email}</bdi>
                  </a>,
                ],
                [
                  t('members.mobile'),
                  member.mobile && (
                    <a href={`tel:${member.mobile}`} className="text-brand">
                      <bdi dir="ltr">{mobile(member.mobile)}</bdi>
                    </a>
                  ),
                ],
                [t('members.joined'), instantDate(member.joinedAt)],
                [
                  t('members.teams'),
                  member.teams.length > 0 && (
                    <span className="flex flex-wrap gap-x-3 gap-y-1">
                      {member.teams.map((team) =>
                        can('teams:view') ? (
                          <Link key={team.id} to={`/teams/${team.id}`} className="text-brand">
                            {team.name}
                          </Link>
                        ) : (
                          <span key={team.id}>{team.name}</span>
                        ),
                      )}
                    </span>
                  ),
                ],
              ]}
            />
          </AsideCard>
        </>
      }
    >
      <FormSection
        title={t('members.roleForm.title', { name: member.name })}
        hint={t('members.roleForm.text')}
      >
        <LookupField
          form={form}
          name="roleId"
          label={t('members.role')}
          resource="roles"
          chosen={member.role.name}
        />
      </FormSection>
    </RecordPage>
  );
}
