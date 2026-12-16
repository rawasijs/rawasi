import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isSaudiMobile, normalizeSaudiMobile } from '@rawasi/shared';
import { useToast } from '@/components/common';
import { api } from '@/services/api';
import { errorMessage, fieldError } from '@/utils/errors';

/** The API's own rules: a 6-digit code (Arabic digits too), a password of 8 characters at least. */
const MIN_PASSWORD = 8;
const CODE = /^[\d٠-٩]{6}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The API sends another code a minute after the last one at the soonest. */
const RESEND_AFTER_MS = 60_000;

export type Via = 'email' | 'mobile';
type Destination = { email: string } | { mobile: string };
type Errors = Partial<Record<'to' | 'code' | 'password', string>>;

/**
 * A forgotten password: a code to the account's email or mobile, then the code and a new
 * password. The API answers the same whether or not the account exists, and so does the screen.
 */
export function useForgotPasswordData() {
  const { t } = useTranslation();
  const toast = useToast();
  const [via, setVia] = useState<Via>('email');
  const [values, setValues] = useState({ email: '', mobile: '', code: '', password: '' });
  const [sentTo, setSentTo] = useState<Destination | null>(null);
  const [canResend, setCanResend] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sentTo || canResend) return;
    const timer = setTimeout(() => setCanResend(true), RESEND_AFTER_MS);
    return () => clearTimeout(timer);
  }, [sentTo, canResend]);

  const set = (field: keyof typeof values) => (text: string) =>
    setValues({ ...values, [field]: text });

  const send = async (to?: Destination) => {
    let target = to;
    if (!target) {
      const email = values.email.trim().toLowerCase();
      if (via === 'email' && !EMAIL.test(email)) return setErrors({ to: t('auth.invalidEmail') });
      if (via === 'mobile' && !isSaudiMobile(values.mobile))
        return setErrors({ to: t('forgot.invalidMobile') });
      target = via === 'email' ? { email } : { mobile: normalizeSaudiMobile(values.mobile)! };
    }
    setErrors({});
    setError(null);
    setBusy(true);
    try {
      await api.auth.password.forgot(target);
      setSentTo(target);
      setCanResend(false);
    } catch (e) {
      setError(e);
    }
    setBusy(false);
  };

  const reset = async () => {
    const e: Errors = {};
    if (!CODE.test(values.code.trim())) e.code = t('forgot.invalidCode');
    if (values.password.length < MIN_PASSWORD) e.password = t('users.form.shortPassword');
    setErrors(e);
    if (Object.keys(e).length || !sentTo) return;
    setError(null);
    setBusy(true);
    try {
      await api.auth.password.reset({
        ...sentTo,
        code: values.code.trim(),
        password: values.password,
      });
      toast(t('forgot.done'));
      router.back();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return {
    via,
    setVia: (v: Via) => {
      setErrors({});
      setVia(v);
    },
    values,
    set,
    sent: sentTo !== null,
    canResend,
    errors: {
      ...errors,
      code: errors.code ?? fieldError(error, 'code'),
      password: errors.password ?? fieldError(error, 'password'),
    },
    failure: error ? errorMessage(error) : null,
    busy,
    send: () => send(),
    resend: () => (sentTo ? send(sentTo) : Promise.resolve()),
    reset,
  };
}
