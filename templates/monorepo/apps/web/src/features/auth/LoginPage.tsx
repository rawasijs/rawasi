import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { api, session } from '@/api/client';
import { Button } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { FormError } from '@/components/States';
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

/** Sign-in: people are added by an administrator (the starter has no self sign-up). */
export function LoginPage() {
  const { t } = useTranslation();
  const { status } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [shown, setShown] = useState(false);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const submit = useMutation({
    mutationFn: (v: Values) => api.auth.login(v),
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

  return (
    <div className="flex min-h-screen flex-wrap">
      <section className="flex flex-[1_1_440px] flex-col justify-between gap-8 bg-brand px-[clamp(24px,5%,64px)] py-10 text-white">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-11 items-center justify-center rounded-xl bg-white/15"
          >
            <Icon name="logo" size={24} />
          </span>
          <span className="font-display text-2xl font-bold">{t('app.name')}</span>
        </div>
        <h1 className="max-w-[460px] font-display text-4xl leading-[1.35] font-semibold">
          {t('auth.headline')}
        </h1>
        <p className="text-[13px] text-brand-soft">
          {t('auth.copyright', { year: new Date().getFullYear() })}
        </p>
      </section>

      <section className="flex flex-[1_1_440px] items-center justify-center px-6 py-10">
        <div className="flex w-full max-w-[400px] flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-[26px] leading-[1.35] font-semibold">
              {t('auth.title')}
            </h2>
            <p className="text-muted">{t('auth.subtitle')}</p>
          </div>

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
            <FormError error={submit.error} />
            <Button type="submit" busy={submit.isPending} className="min-h-12 text-[15.5px]">
              {t('auth.submit')}
            </Button>
          </form>
          <p className="text-center text-[13px] text-faint">{t('auth.note')}</p>
        </div>
      </section>
    </div>
  );
}
