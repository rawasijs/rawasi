import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import type { MemberAccess } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { OpenRecord } from '@/components/records/RecordPage';
import { AccessRecord, type Access } from '@/features/roles/AccessRecord';

const accessOf = (a: MemberAccess): Access => ({ ...a, isAdmin: false, locked: a.locked ?? null });
const ALSO = [keys.roles];

/** What one member may do in the organization: their role, then keys given to or taken from them. */
export function MemberAccessPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  return (
    <OpenRecord
      queryKey={[...keys.members, 'access']}
      read={async (member) => accessOf(await api.members.access(member))}
      back={{ to: `/members/${id}`, label: t('members.person') }}
    >
      {(access, back) =>
        access && (
          <AccessRecord
            access={access}
            back={back}
            resource="members"
            roles={{ opens: 'roles:view', lookup: 'roles', read: api.roles.get }}
            catalog={{ queryKey: keys.permissions, read: api.roles.permissions }}
            save={async (member, { roleId, granted, denied }) =>
              accessOf(await api.members.setAccess(member, { roleId, granted, denied }))
            }
            queryKey={keys.members}
            also={ALSO}
          />
        )
      }
    </OpenRecord>
  );
}
