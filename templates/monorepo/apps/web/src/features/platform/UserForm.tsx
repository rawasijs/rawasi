import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { isSaudiMobile } from '@rawasi/shared';
import type { StaffRoleOption, User } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { api, session } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { Field, Input } from '@/components/Field';
import { Panel } from '@/components/Panel';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useSession } from '@/features/auth/useSession';
import { fieldError } from '@/lib/errors';

/** The API's own rule for a password (`CreateUserDto`): 8 characters at least. */
const MIN_PASSWORD = 8;

const name = z.string().trim().min(2, 'users.form.shortName');
const newSchema = z.object({
  name,
  email: z
    .string()
    .trim()
    .min(1, 'auth.required')
    .pipe(z.email({ error: 'auth.invalidEmail' })),
  password: z.string().min(MIN_PASSWORD, 'users.form.shortPassword'),
  mobile: z
    .string()
    .trim()
    .refine((m) => m === '' || isSaudiMobile(m), 'users.form.invalidMobile'),
  isActive: z.boolean(),
  twoFactorOff: z.boolean(),
});
const editSchema = newSchema.extend({
  email: z.string(),
  // Empty keeps the old password.
  password: z.union([z.literal(''), z.string().min(MIN_PASSWORD, 'users.form.shortPassword')]),
});
type Values = z.infer<typeof newSchema>;

/**
 * A new person (with a first password and a role), or one being changed. A person cannot change
 * their own role or stop themselves (the API refuses it too), so those fields are not shown then.
 */
export function UserForm({ user, onClose }: { user?: User; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const { user: me } = useSession();
  const self = !!user && user.id === me?.id;
  const [role, setRole] = useState<StaffRoleOption | null>(user?.staffRole ?? null);
  const form = useForm<Values>({
    resolver: zodResolver(user ? editSchema : newSchema),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      password: '',
      mobile: user?.mobile ?? '',
      isActive: user?.isActive ?? true,
      twoFactorOff: false,
    },
  });
  const save = useMutation({
    mutationFn: (v: Values) =>
      user
        ? api.platform.users.update(user.id, {
            name: v.name,
            mobile: v.mobile || null,
            ...(v.password ? { password: v.password } : {}),
            ...(self ? {} : { staffRoleId: role?.id ?? null, isActive: v.isActive }),
            ...(v.twoFactorOff ? { twoFactor: false as const } : {}),
          })
        : api.platform.users.create({
            name: v.name,
            email: v.email,
            password: v.password,
            staffRoleId: role?.id,
            locale: LOCALE,
            ...(v.mobile ? { mobile: v.mobile } : {}),
          }),
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: keys.users });
      void client.invalidateQueries({ queryKey: keys.staffRoles });
      // The menu shows the signed-in person's name: read it again after they change it.
      if (self) void api.auth.me().then(session.setUser, () => undefined);
      toast(user ? t('users.form.saved') : t('users.form.created', { name: saved.name }));
      onClose();
    },
  });
  const err = (field: keyof Values) => {
    const m = form.formState.errors[field]?.message;
    return m ? t(m as 'auth.required') : fieldError(save.error, field);
  };

  return (
    <Panel
      title={user ? t('users.form.editTitle', { name: user.name }) : t('users.form.newTitle')}
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => void form.handleSubmit((v) => save.mutate(v))(e)}
      >
        <Field label={t('users.form.name')} error={err('name')}>
          {(p) => <Input {...p} autoComplete="off" {...form.register('name')} />}
        </Field>
        <Field
          label={t('users.form.email')}
          error={err('email')}
          hint={user ? t('users.form.emailFixed') : undefined}
        >
          {(p) => (
            <Input
              {...p}
              type="email"
              dir="ltr"
              autoComplete="off"
              className="text-end"
              disabled={!!user}
              {...form.register('email')}
            />
          )}
        </Field>
        <Field
          label={`${t('users.form.mobile')} ${t('common.optional')}`}
          hint={t('users.form.mobileHint')}
          error={err('mobile')}
        >
          {(p) => (
            <Input
              {...p}
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="off"
              placeholder="05xxxxxxxx"
              className="text-end"
              {...form.register('mobile')}
            />
          )}
        </Field>
        <Field
          label={t(user ? 'users.form.newPassword' : 'users.form.password')}
          hint={t(user ? 'users.form.newPasswordHint' : 'users.form.passwordHint')}
          error={err('password')}
        >
          {(p) => (
            <Input
              {...p}
              type="password"
              dir="ltr"
              autoComplete="new-password"
              className="text-end"
              {...form.register('password')}
            />
          )}
        </Field>
        {!self && (
          <>
            <Combobox<StaffRoleOption>
              label={t('users.form.role')}
              value={role?.id ?? null}
              valueLabel={role?.name}
              placeholder={t('users.form.rolePlaceholder')}
              searchPlaceholder={t('users.form.roleSearch')}
              onChange={setRole}
              fetchPage={(p) =>
                api.platform.roles.lookup({ ...p, includeIds: p.includeIds?.join(',') })
              }
              getId={(r) => r.id}
              render={(r) => ({ primary: r.name })}
              error={fieldError(save.error, 'staffRoleId')}
            />
            {user && (
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-brand"
                  {...form.register('isActive')}
                />
                <span className="flex flex-col">
                  <span className="font-medium">{t('users.form.active')}</span>
                  <span className="text-[12.5px] text-faint">{t('users.form.activeHint')}</span>
                </span>
              </label>
            )}
            {user?.twoFactor && (
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-brand"
                  {...form.register('twoFactorOff')}
                />
                <span className="flex flex-col">
                  <span className="font-medium">{t('users.form.twoFactorOff')}</span>
                  <span className="text-[12.5px] text-faint">
                    {t('users.form.twoFactorOffHint')}
                  </span>
                </span>
              </label>
            )}
          </>
        )}
        <FormError error={save.error} />
        <Button type="submit" busy={save.isPending}>
          {user ? t('common.save') : t('users.form.submitNew')}
        </Button>
      </form>
    </Panel>
  );
}
