import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { RoleOption } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { useToast, type LookupOption } from '@/components/common';
import { api } from '@/services/api';
import { errorMessage, fieldError } from '@/utils/errors';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Inviting someone into the organization by email, with one of its roles (its default one if
 * none): someone new writes their name and a password from the link; someone with an account joins.
 */
export function useInviteData() {
  const { t } = useTranslation();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<LookupOption | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const local = !EMAIL.test(email.trim())
    ? t(email.trim() ? 'auth.invalidEmail' : 'auth.required')
    : undefined;

  const send = async () => {
    setChecked(true);
    if (local) return;
    setBusy(true);
    setError(null);
    try {
      const sent = await api.invitations.invite({
        email: email.trim(),
        roleId: role?.id,
        locale: LOCALE,
      });
      toast(
        sent.sentAt
          ? t('invitations.form.sent', { email: sent.email })
          : t('invitations.form.notSent'),
      );
      router.back();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return {
    email,
    setEmail,
    role,
    setRole,
    loadRoles: (search: string, page: number) =>
      api.roles.lookup({ search: search || undefined, page }),
    toRoleOption: (r: RoleOption): LookupOption => ({ id: r.id, label: r.name }),
    error: (checked ? local : undefined) ?? fieldError(error, 'email'),
    busy,
    failure: error ? errorMessage(error) : null,
    send,
  };
}
