import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { isSaudiMobile, normalizeSaudiMobile } from '@rawasi/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { FilterTabs } from '@/components/Filters';
import { FormError } from '@/components/States';
import { fieldError } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';

/** The API's own rules: a 6-digit code, a password of 8 characters at least. */
const MIN_PASSWORD = 8;
/** The API sends another code a minute after the last one at the soonest. */
const RESEND_AFTER_MS = 60_000;

type Via = 'email' | 'mobile';

const destination = z.object({
  email: z.string().trim(),
  mobile: z.string().trim(),
});
const resetSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[\d٠-٩]{6}$/, 'forgot.invalidCode'),
  password: z.string().min(MIN_PASSWORD, 'users.form.shortPassword'),
});
type Destination = z.infer<typeof destination>;
type ResetValues = z.infer<typeof resetSchema>;

/**
 * A forgotten password: a code to the account's email or mobile, then the code and a new
 * password. The API answers the same whether or not the account exists, and so does this page.
 */
export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [via, setVia] = useState<Via>('email');
  const [sentTo, setSentTo] = useState<{ email: string } | { mobile: string } | null>(null);
  const [canResend, setCanResend] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  const ask = useForm<Destination>({
    resolver: zodResolver(destination),
    defaultValues: { email: '', mobile: '' },
  });
  const reset = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { code: '', password: '' },
  });

  const send = useMutation({
    mutationFn: (to: { email: string } | { mobile: string }) => api.auth.password.forgot(to),
    onSuccess: (_, to) => {
      setSentTo(to);
      setCanResend(false);
    },
  });
  useEffect(() => {
    if (!sentTo || canResend) return;
    const timer = setTimeout(() => setCanResend(true), RESEND_AFTER_MS);
    return () => clearTimeout(timer);
  }, [sentTo, canResend]);

  const change = useMutation({
    mutationFn: (v: ResetValues) => api.auth.password.reset({ ...sentTo!, ...v }),
    onSuccess: () =>
      void navigate('/login', { replace: true, state: { notice: t('forgot.done') } }),
  });

  const submitDestination = ask.handleSubmit((v) => {
    setCheckError(null);
    if (via === 'email') {
      if (!z.email().safeParse(v.email).success) return setCheckError(t('auth.invalidEmail'));
      send.mutate({ email: v.email.toLowerCase() });
    } else {
      if (!isSaudiMobile(v.mobile)) return setCheckError(t('forgot.invalidMobile'));
      send.mutate({ mobile: normalizeSaudiMobile(v.mobile)! });
    }
  });
  const err = (name: keyof ResetValues) => {
    const m = reset.formState.errors[name]?.message;
    return m ? t(m as 'forgot.invalidCode') : fieldError(change.error, name);
  };

  return (
    <AuthLayout
      title={t('forgot.title')}
      subtitle={t('forgot.subtitle')}
      footer={
        <Link to="/login" className="self-center text-[13.5px]">
          {t('forgot.back')}
        </Link>
      }
    >
      {!sentTo ? (
        <form
          noValidate
          className="flex flex-col gap-3.5"
          onSubmit={(e) => void submitDestination(e)}
        >
          <FilterTabs
            label={t('forgot.via')}
            value={via}
            options={[
              { value: 'email', label: t('forgot.byEmail') },
              { value: 'mobile', label: t('forgot.byMobile') },
            ]}
            onChange={(v) => {
              setCheckError(null);
              setVia(v);
            }}
          />
          {via === 'email' ? (
            <Field label={t('forgot.email')} error={checkError ?? undefined}>
              {(p) => (
                <Input
                  {...p}
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  className="text-end"
                  {...ask.register('email')}
                />
              )}
            </Field>
          ) : (
            <Field label={t('forgot.mobile')} error={checkError ?? undefined}>
              {(p) => (
                <Input
                  {...p}
                  type="tel"
                  dir="ltr"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="05xxxxxxxx"
                  className="text-end"
                  {...ask.register('mobile')}
                />
              )}
            </Field>
          )}
          <FormError error={send.error} />
          <Button type="submit" busy={send.isPending} className="min-h-12">
            {t('forgot.send')}
          </Button>
        </form>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-3.5"
          onSubmit={(e) => void reset.handleSubmit((v) => change.mutate(v))(e)}
        >
          <p
            role="status"
            className="rounded-[10px] bg-brand-soft px-3 py-2.5 text-[13.5px] text-brand"
          >
            {t('forgot.sent')}
          </p>
          <Field label={t('forgot.code')} error={err('code')}>
            {(p) => (
              <Input
                {...p}
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="num text-center text-lg tracking-[0.3em]"
                {...reset.register('code')}
              />
            )}
          </Field>
          <Field
            label={t('forgot.password')}
            hint={t('forgot.passwordHint')}
            error={err('password')}
          >
            {(p) => (
              <Input
                {...p}
                type="password"
                dir="ltr"
                autoComplete="new-password"
                className="text-end"
                {...reset.register('password')}
              />
            )}
          </Field>
          <FormError error={change.error} />
          <Button type="submit" busy={change.isPending} className="min-h-12">
            {t('forgot.submit')}
          </Button>
          <Button
            variant="secondary"
            disabled={!canResend}
            busy={send.isPending}
            onClick={() => send.mutate(sentTo)}
          >
            {t('forgot.resend')}
          </Button>
          {!canResend && (
            <p className="text-center text-[12.5px] text-faint">{t('forgot.resendSoon')}</p>
          )}
        </form>
      )}
    </AuthLayout>
  );
}
