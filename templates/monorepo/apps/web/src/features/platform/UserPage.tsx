import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { isSaudiMobile } from '@rawasi/shared';
import { useCan } from '@rawasi/react-hooks';
// rawasi:feature organizations
import { Link } from 'react-router';
// rawasi:end organizations
import type { User } from '@starter/api-types';
import { activeTone, instantDate, LOCALE } from '@starter/shared';
import { api, session } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { checkWith } from '@/components/records/checkWith';
import { LookupField, SwitchField, TextField } from '@/components/records/fields';
import {
  AboutCard,
  // rawasi:feature organizations
  AsideCard,
  // rawasi:end organizations
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { AccessCard } from '@/features/roles/AccessCard';
import { useSession } from '@/features/auth/useSession';

/** The API's own rule for a password (`CreateUserDto`): 8 characters at least. */
const MIN_PASSWORD = 8;

const start = (u: User | undefined) => ({
  name: u?.name ?? '',
  email: u?.email ?? '',
  password: '',
  mobile: u?.mobile ?? '',
  staffRoleId: u?.staffRole?.id ?? '',
  isActive: u?.isActive ?? true,
  twoFactorOff: false,
});
const person = z.object({
  name: z.string().trim().min(2, 'users.form.shortName'),
  email: z.string(),
  // Empty keeps the old password.
  password: z
    .string()
    .refine((p) => p === '' || p.length >= MIN_PASSWORD, 'users.form.shortPassword'),
  mobile: z
    .string()
    .trim()
    .refine((m) => m === '' || isSaudiMobile(m), 'users.form.invalidMobile'),
  staffRoleId: z.string(),
  isActive: z.boolean(),
  twoFactorOff: z.boolean(),
});
const checkSaved = checkWith(person);
const checkNew = checkWith(
  person.extend({
    email: z
      .string()
      .trim()
      .min(1, 'auth.required')
      .pipe(z.email({ error: 'auth.invalidEmail' })),
    password: z.string().min(MIN_PASSWORD, 'users.form.shortPassword'),
  }),
);
/** How many hold a staff role. */
const ALSO = [keys.staffRoles];

/** One account of the app: who they are, how they sign in, their role in the app's staff. */
export function UserPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.users}
      read={api.platform.users.get}
      back={{ to: '/platform/users', label: t('users.title') }}
    >
      {(user, back) => <UserRecord user={user} back={back} />}
    </OpenRecord>
  );
}

function UserRecord({ user, back }: { user: User | undefined; back: ListLink }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const { user: me } = useSession();
  // Nobody changes their own role or stops themselves (the API refuses it too).
  const self = !!user && user.id === me?.id;
  const form = useRecord({
    row: user,
    start,
    check: user ? checkSaved : checkNew,
    create: (v) =>
      api.platform.users.create({
        name: v.name,
        email: v.email,
        password: v.password,
        staffRoleId: v.staffRoleId || undefined,
        locale: LOCALE,
        ...(v.mobile ? { mobile: v.mobile } : {}),
      }),
    update: async (id, v) => {
      const saved = await api.platform.users.update(id, {
        name: v.name,
        mobile: v.mobile || null,
        ...(v.password ? { password: v.password } : {}),
        ...(self ? {} : { staffRoleId: v.staffRoleId || null, isActive: v.isActive }),
        ...(v.twoFactorOff ? { twoFactor: false as const } : {}),
      });
      // The menu shows the signed-in person's name: read it again after they change it.
      if (self) void api.auth.me().then(session.setUser, () => undefined);
      return saved;
    },
    queryKey: keys.users,
    also: ALSO,
  });
  return (
    <RecordPage
      resource="users"
      queryKey={keys.users}
      also={ALSO}
      row={user}
      form={form}
      back={back}
      title={user?.name ?? t('users.form.newTitle')}
      mark={
        user && (
          <>
            {self && <span className="text-sm font-normal text-faint">{t('common.you')}</span>}
            {user.isAdmin && <Chip tone="brand">{t('users.admin')}</Chip>}
            <Chip tone={activeTone(user.isActive)}>
              {t(user.isActive ? 'users.status.active' : 'users.status.inactive')}
            </Chip>
          </>
        )
      }
      submit={t('users.form.submit')}
      again
      remove={
        user &&
        !self && {
          run: () => api.platform.users.remove(user.id),
          title: t('users.remove.title', { name: user.name }),
          text: t('users.remove.text'),
          done: t('users.remove.done', { name: user.name }),
        }
      }
      aside={
        user && (
          <>
            {/* rawasi:feature organizations */}
            <Organizations user={user} />
            {/* rawasi:end organizations */}
            <AccessCard
              to={`/platform/users/${user.id}/permissions`}
              own={user.ownPermissions}
              everything={user.isAdmin}
              editable={!self && can('users:update')}
            />
            <AboutCard
              row={user}
              facts={[
                [
                  t('users.lastLogin'),
                  user.lastLoginAt ? instantDate(user.lastLoginAt) : t('users.never'),
                ],
              ]}
            />
          </>
        )
      }
    >
      <FormSection title={t('records.details')}>
        <TextField form={form} name="name" label={t('users.form.name')} autoComplete="off" />
        <TextField
          form={form}
          name="email"
          label={t('users.form.email')}
          hint={user ? t('users.form.emailFixed') : undefined}
          type="email"
          autoComplete="off"
          disabled={!!user}
          ltr
        />
        <TextField
          form={form}
          name="mobile"
          label={t('users.form.mobile')}
          hint={t('users.form.mobileHint')}
          type="tel"
          placeholder="05xxxxxxxx"
          autoComplete="off"
          optional
          ltr
        />
        {!self && (
          <LookupField
            form={form}
            name="staffRoleId"
            label={t('users.form.role')}
            resource="platform/roles"
            chosen={user?.staffRole?.name}
            none={t('users.form.rolePlaceholder')}
          />
        )}
      </FormSection>
      <FormSection title={t('users.form.signIn')}>
        <TextField
          form={form}
          name="password"
          label={t(user ? 'users.form.newPassword' : 'users.form.password')}
          hint={t(user ? 'users.form.newPasswordHint' : 'users.form.passwordHint')}
          type="password"
          autoComplete="new-password"
          ltr
        />
        {user && !self && (
          <SwitchField
            form={form}
            name="isActive"
            label={t('users.form.active')}
            hint={t('users.form.activeHint')}
          />
        )}
        {user?.twoFactor && !self && (
          <SwitchField
            form={form}
            name="twoFactorOff"
            label={t('users.form.twoFactorOff')}
            hint={t('users.form.twoFactorOffHint')}
          />
        )}
      </FormSection>
    </RecordPage>
  );
}
// rawasi:feature organizations

/** The organizations a person is in, and their role in each. */
function Organizations({ user }: { user: User }) {
  const { t } = useTranslation();
  const { can } = useCan();
  return (
    <AsideCard title={t('users.organizations')}>
      {user.organizations.length === 0 && (
        <p className="text-sm text-muted">{t('users.noOrganizations')}</p>
      )}
      {user.organizations.map((o) => (
        <span key={o.id} className="flex flex-wrap items-center justify-between gap-2">
          {can('organizations:view') ? (
            <Link to={`/platform/organizations/${o.id}`} className="font-medium text-brand">
              {o.name}
            </Link>
          ) : (
            <span className="font-medium">{o.name}</span>
          )}
          <Chip tone={o.isOwner ? 'brand' : 'plain'}>{o.role}</Chip>
        </span>
      ))}
    </AsideCard>
  );
}
// rawasi:end organizations
