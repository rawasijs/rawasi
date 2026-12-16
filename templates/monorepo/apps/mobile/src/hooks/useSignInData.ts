import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isHttpError } from '@rawasi/http';
import { api, session } from '@/services/api';
import { deviceName } from '@/utils/device';
import { errorMessage } from '@/utils/errors';

type Errors = Partial<Record<'email' | 'password' | 'code', string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Signing in: email and password, then (with two-step sign-in on, when the API answers
 * MFA_REQUIRED) the code from the authenticator app. People are added by an administrator.
 */
export function useSignInData() {
  const { t } = useTranslation();
  const [values, setValues] = useState({ email: '', password: '', code: '' });
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (field: keyof typeof values) => (text: string) =>
    setValues({ ...values, [field]: text });

  const check = (): Errors => {
    const e: Errors = {};
    if (step === 'code') {
      if (!values.code.trim()) e.code = t('auth.required');
      return e;
    }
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
        ...(step === 'code' ? { code: values.code.trim() } : {}),
        device: deviceName(),
      });
      // The protected routes move to the tabs once the session starts.
      session.start(started);
    } catch (err) {
      if (isHttpError(err) && err.code === 'MFA_REQUIRED') setStep('code');
      else setFailure(errorMessage(err));
      setBusy(false);
    }
  };

  return {
    values,
    set,
    step,
    /** Back from the code to the email and password. */
    back: () => {
      setFailure(null);
      setValues({ ...values, code: '' });
      setStep('password');
    },
    forgot: () => router.push('/forgot-password'),
    errors,
    failure,
    busy,
    submit,
  };
}
