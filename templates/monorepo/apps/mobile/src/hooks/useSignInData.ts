import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, session } from '@/services/api';
import { errorMessage } from '@/utils/errors';

type Errors = Partial<Record<'email' | 'password', string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Signing in: the two fields, their checks, the call. People are added by an administrator. */
export function useSignInData() {
  const { t } = useTranslation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (field: keyof typeof values) => (text: string) =>
    setValues({ ...values, [field]: text });

  const check = (): Errors => {
    const e: Errors = {};
    if (!values.email.trim()) e.email = t('auth.required');
    else if (!EMAIL.test(values.email.trim())) e.email = t('auth.invalidEmail');
    if (!values.password) e.password = t('auth.required');
    return e;
  };

  const submit = async () => {
    const e = check();
    setErrors(e);
    setFailure(null);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const started = await api.auth.login({
        email: values.email.trim(),
        password: values.password,
      });
      // The protected routes move to the tabs once the session starts.
      session.start(started);
    } catch (err) {
      setFailure(errorMessage(err));
      setBusy(false);
    }
  };

  return { values, set, errors, failure, busy, submit };
}
