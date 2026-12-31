import { useState } from 'react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { isHttpError } from '@rawasi/http';
import { api, session } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { FormError } from '@/components/States';
import { thisDevice } from '@/lib/device';
import { AuthLayout } from './AuthLayout';
import { cancelled, signInWithPasskey } from './passkeys';
import { useSession } from './useSession';

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'auth.required')
    .pipe(z.email({ error: 'auth.invalidEmail' })),
  password: z.string().min(1, 'auth.required'),
});
type Values = z.infer<typeof schema>;

/**
 * Sign-in: people are added (or, with organizations, invited into theirs), or sign up while the
 * app takes sign-ups (then the page shows the way). With two-step sign-in on, the API answers
 * MFA_REQUIRED and the page asks for the code next. A passkey stands for both.
 */
export function LoginPage() {
  const { t } = useTranslation();
  const { status } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string; notice?: string } | null;
  const from = state?.from ?? '/';
  const [shown, setShown] = useState(false);
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [code, setCode] = useState('');

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const submit = useMutation({
    mutationFn: (v: Values & { code?: string }) => api.auth.login({ ...v, device: thisDevice() }),
    onSuccess: (s) => {
      session.start(s);
      void navigate(from, { replace: true });
    },
    onError: (e) => {
      if (isHttpError(e) && e.code === 'MFA_REQUIRED') {
        setStep('code');
        submit.reset();
      }
    },
  });

  // No email first: the device knows whose passkeys it has, and asks which.
  const passkey = useMutation({
    mutationFn: signInWithPasskey,
    onSuccess: (s) => {
      session.start(s);
      void navigate(from, { replace: true });
    },
  });

  if (status === 'signed-in') return <Navigate to={from} replace />;
  const err = (name: keyof Values) => {
    const m = form.formState.errors[name]?.message;
    return m ? t(m as 'auth.required') : undefined;
  };

  if (step === 'code')
    return (
      <AuthLayout title={t('auth.codeTitle')} subtitle={t('auth.codeSubtitle')}>
        <form
          noValidate
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) submit.mutate({ ...form.getValues(), code: code.trim() });
          }}
        >
          <Field label={t('auth.code')} hint={t('auth.codeHint')}>
            {(p) => (
              <Input
                {...p}
                dir="ltr"
                autoComplete="one-time-code"
                className="num text-center text-lg tracking-[0.3em]"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
          </Field>
          <FormError error={submit.error} />
          <Button type="submit" busy={submit.isPending} className="min-h-12 text-[15.5px]">
            {t('auth.verify')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              submit.reset();
              setCode('');
              setStep('password');
            }}
          >
            {t('auth.back')}
          </Button>
        </form>
      </AuthLayout>
    );

  return (
    <AuthLayout title={t('auth.title')} subtitle={t('auth.subtitle')} footer={<SignUpNote />}>
      {state?.notice && (
        <p
          role="status"
          className="rounded-[10px] bg-brand-soft px-3 py-2.5 text-[13.5px] text-brand"
        >
          {state.notice}
        </p>
      )}
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => void form.handleSubmit((v) => submit.mutate(v))(e)}
      >
        <Field label={t('auth.email')} error={err('email')}>
          {(p) => (
            <Input
              {...p}
              type="email"
              dir="ltr"
              autoComplete="email"
              className="text-end"
              {...form.register('email')}
            />
          )}
        </Field>
        <Field label={t('auth.password')} error={err('password')}>
          {(p) => (
            <span className="flex items-center rounded-[10px] border border-field bg-surface ps-3">
              <Input
                {...p}
                type={shown ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                className="border-0 px-0 text-end"
                {...form.register('password')}
              />
              <button
                type="button"
                onClick={() => setShown((s) => !s)}
                aria-label={t(shown ? 'auth.hidePassword' : 'auth.showPassword')}
                aria-pressed={shown}
                className="flex size-11 shrink-0 items-center justify-center text-muted"
              >
                <Icon name="eye" />
              </button>
            </span>
          )}
        </Field>
        <Link to="/forgot-password" className="self-start text-[13.5px]">
          {t('auth.forgot')}
        </Link>
        <FormError error={submit.error ?? (cancelled(passkey.error) ? null : passkey.error)} />
        {cancelled(passkey.error) && (
          <p role="status" className="text-[13.5px] text-muted">
            {t('account.passkeys.cancelled')}
          </p>
        )}
        <Button type="submit" busy={submit.isPending} className="min-h-12 text-[15.5px]">
          {t('auth.submit')}
        </Button>
        {browserSupportsWebAuthn() && (
          <Button
            variant="secondary"
            icon="key"
            className="min-h-12"
            busy={passkey.isPending}
            onClick={() => {
              submit.reset();
              passkey.mutate();
            }}
          >
            {t('auth.passkey')}
          </Button>
        )}
      </form>
    </AuthLayout>
  );
}

/** The way to sign up while the app takes sign-ups; otherwise, who to ask for an account. */
function SignUpNote() {
  const { t } = useTranslation();
  const signUp = useQuery({
    queryKey: keys.signUp,
    queryFn: api.auth.signUpStatus,
    staleTime: Infinity,
  });
  return signUp.data?.open ? (
    <Link to="/sign-up" className="text-center text-[13.5px]">
      {t('auth.signUp')}
    </Link>
  ) : (
    <p className="text-center text-[13px] text-faint">{t('auth.note')}</p>
  );
}
