import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import type { UserAccess } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { OpenRecord } from '@/components/records/RecordPage';
import { Switch } from '@/components/Switch';
import { useSession } from '@/features/auth/useSession';
import { AccessRecord, type Access } from '@/features/roles/AccessRecord';

const accessOf = ({ staffRole, ...a }: UserAccess): Access => ({
  ...a,
  role: staffRole ?? null,
  locked: a.locked ?? null,
});
const ALSO = [keys.staffRoles];

/** What one account may do in the app: a staff role, then keys given to them or taken from them. */
export function UserAccessPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const iAmAdmin = useSession().user?.isAdmin === true;
  return (
    <OpenRecord
      queryKey={[...keys.users, 'access']}
      read={async (user) => accessOf(await api.platform.users.access(user))}
      back={{ to: `/platform/users/${id}`, label: t('users.person') }}
    >
      {(access, back) =>
        access && (
          <AccessRecord
            access={access}
            back={back}
            resource="users"
            roles={{
              opens: 'staff-roles:view',
              lookup: 'platform/roles',
              read: api.platform.roles.get,
            }}
            catalog={{ queryKey: keys.staffPermissions, read: api.platform.roles.permissions }}
            save={async (user, { roleId, ...body }) =>
              accessOf(
                await api.platform.users.setAccess(user, { ...body, staffRoleId: roleId || null }),
              )
            }
            queryKey={keys.users}
            also={ALSO}
            noRole={t('access.noRole')}
            before={(isAdmin, set) =>
              iAmAdmin && (
                <div className="col-span-full">
                  <Switch checked={isAdmin} onChange={set}>
                    <span className="flex flex-col">
                      <span className="font-semibold">{t('access.admin')}</span>
                      <span className="text-[12.5px] text-faint">{t('access.adminHint')}</span>
                    </span>
                  </Switch>
                </div>
              )
            }
          />
        )
      }
    </OpenRecord>
  );
}
