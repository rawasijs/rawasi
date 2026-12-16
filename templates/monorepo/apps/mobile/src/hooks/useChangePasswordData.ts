import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/components/common';
import { api } from '@/services/api';
import { sessionsChanged } from '@/store';
import { errorMessage, fieldError } from '@/utils/errors';

/** The API's own rule for a password: 8 characters at least. */
const MIN_PASSWORD = 8;

type Field = 'currentPassword' | 'newPassword';

/** My new password, with my current one: my other devices are signed out, this one stays. */
export function useChangePasswordData() {
  const { t } = useTranslation();
  const toast = useToast();
  const [values, setValues] = useState({ currentPassword: '', newPassword: '' });
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const local: Partial<Record<Field, string>> = {
    currentPassword: values.currentPassword ? undefined : t('auth.required'),
    newPassword:
      values.newPassword.length < MIN_PASSWORD ? t('users.form.shortPassword') : undefined,
  };
  const shown = (field: Field) => (checked ? local[field] : undefined) ?? fieldError(error, field);

  const save = async () => {
    setChecked(true);
    if (local.currentPassword || local.newPassword) return;
    setBusy(true);
    setError(null);
    try {
      await api.auth.password.change(values);
      sessionsChanged();
      toast(t('account.password.done'));
      router.back();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return {
    values,
    set: (field: Field) => (text: string) => setValues({ ...values, [field]: text }),
    errors: { currentPassword: shown('currentPassword'), newPassword: shown('newPassword') },
    // A wrong current password is said under its field; anything else under the form.
    failure: error && !fieldError(error, 'currentPassword') ? errorMessage(error) : null,
    busy,
    save,
  };
}
