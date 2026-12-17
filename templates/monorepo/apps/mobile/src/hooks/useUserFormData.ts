import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isSaudiMobile } from '@rawasi/shared';
import type { StaffRoleOption } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { useToast, type LookupOption } from '@/components/common';
import { api, session } from '@/services/api';
import { usersChanged, useUsersStore } from '@/store';
import { errorMessage, fieldError } from '@/utils/errors';
import { useSession } from './useSession';

/** The API's own rule for a password: 8 characters at least. */
const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * A new person (with a first password and a role), or one from the list being changed. A person
 * cannot change their own role or stop themselves (the API refuses it too): those stay hidden.
 */
export function useUserFormData(id?: string) {
  const { t } = useTranslation();
  const toast = useToast();
  const { user: me } = useSession();
  const existing = useUsersStore((s) => (id ? (s.items.find((x) => x.id === id) ?? null) : null));
  const self = !!existing && existing.id === me?.id;
  const [values, setValues] = useState({
    name: existing?.name ?? '',
    email: existing?.email ?? '',
    password: '',
    mobile: existing?.mobile ?? '',
    isActive: existing?.isActive ?? true,
  });
  const [role, setRole] = useState<LookupOption | null>(
    existing?.staffRole ? { id: existing.staffRole.id, label: existing.staffRole.name } : null,
  );
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const local = {
    name: values.name.trim().length < 2 ? t('users.form.shortName') : undefined,
    email:
      !existing && !EMAIL.test(values.email.trim())
        ? t(values.email.trim() ? 'auth.invalidEmail' : 'auth.required')
        : undefined,
    password:
      (!existing || values.password) && values.password.length < MIN_PASSWORD
        ? t('users.form.shortPassword')
        : undefined,
    mobile:
      values.mobile.trim() && !isSaudiMobile(values.mobile)
        ? t('users.form.invalidMobile')
        : undefined,
  };
  const shown = (field: keyof typeof local) =>
    (checked ? local[field] : undefined) ?? fieldError(error, field);

  const save = async () => {
    setChecked(true);
    if (local.name || local.email || local.password || local.mobile) return;
    setBusy(true);
    setError(null);
    try {
      if (existing) {
        await api.platform.users.update(existing.id, {
          name: values.name.trim(),
          mobile: values.mobile.trim() || null,
          ...(values.password ? { password: values.password } : {}),
          ...(self ? {} : { staffRoleId: role?.id ?? null, isActive: values.isActive }),
        });
        // The «more» tab shows the signed-in person's name: read it again after they change it.
        if (self) void api.auth.me().then(session.setUser, () => undefined);
        toast(t('users.form.saved'));
      } else {
        const made = await api.platform.users.create({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          staffRoleId: role?.id,
          locale: LOCALE,
          ...(values.mobile.trim() ? { mobile: values.mobile.trim() } : {}),
        });
        toast(t('users.form.created', { name: made.name }));
      }
      usersChanged();
      router.back();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return {
    editing: !!existing,
    name: existing?.name ?? '',
    self,
    values,
    set: (field: 'name' | 'email' | 'password' | 'mobile') => (text: string) =>
      setValues({ ...values, [field]: text }),
    setActive: (isActive: boolean) => setValues({ ...values, isActive }),
    role,
    setRole,
    loadRoles: (search: string, page: number) =>
      api.platform.roles.lookup({ search: search || undefined, page }),
    toRoleOption: (r: StaffRoleOption): LookupOption => ({ id: r.id, label: r.name }),
    errors: {
      name: shown('name'),
      email: shown('email'),
      password: shown('password'),
      mobile: shown('mobile'),
    },
    busy,
    failure: error ? errorMessage(error) : null,
    save,
  };
}
