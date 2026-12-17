import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';
import { z } from 'zod';
import { isSaudiMobile } from '@rawasi/shared';
import { LOCALE } from '@starter/shared';
import { api, session } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, ButtonLink } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { FormError, Skeleton } from '@/components/States';
import { thisDevice } from '@/lib/device';
import { fieldError } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';
import { useSession } from './useSession';

const MIN_PASSWORD = 8;

const schema = z.object({
  name: z.string().trim().min(2, 'users.form.shortName'),
  email: z
    .string()
    .trim()
    .min(1, 'auth.required')
    .pipe(z.email({ error: 'auth.invalidEmail' })),
  password: z.string().min(MIN_PASSWORD, 'users.form.shortPassword'),
  // rawasi:feature organizations
  organizationName: z.string().trim().min(2, 'users.form.shortName'),
  // rawasi:end organizations
  mobile: z
    .string()
    .trim()
    .refine((m) => m === '' || isSaudiMobile(m), 'users.form.invalidMobile'),
});
type Values = z.infer<typeof schema>;

/**
 * Signing up, while the app takes sign-ups (`SIGN_UP=open`): an account (with organizations, and
 * its organization, of which the person is the owner), signed straight in. Closed, the page says
 * whom to ask.
 */
export function SignUpPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { status } = useSession();
  const open = useQuery({
    queryKey: keys.signUp,
    queryFn: api.auth.signUpStatus,
    staleTime: Infinity,
  });
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      // rawasi:feature organizations
      organizationName: '',
      // rawasi:end organizations
      mobile: '',
    },
  });
  const signUp = useMutation({
    mutationFn: (v: Values) =>
      api.auth.signUp({
        name: v.name,
        email: v.email,
        password: v.password,
        // rawasi:feature organizations
        organizationName: v.organizationName,
        // rawasi:end organizations
        ...(v.mobile ? { mobile: v.mobile } : {}),
        locale: LOCALE,
        device: thisDevice(),
      }),
    onSuccess: (s) => {
      session.start(s);
      void navigate('/', { replace: true });
    },
  });
  const err = (name: keyof Values) => {
    const m = form.formState.errors[name]?.message;
    return m ? t(m as 'auth.required') : fieldError(signUp.error, name);
  };

  if (status === 'signed-in') return <Navigate to="/" replace />;
  if (open.isPending)
    return (
      <AuthLayout title={t('signUp.title')}>
        <Skeleton rows={4} />
      </AuthLayout>
    );
  if (!open.data?.open)
    return (
      <AuthLayout title={t('signUp.closedTitle')} subtitle={t('signUp.closedText')}>
        <ButtonLink to="/login" variant="secondary">
          {t('signUp.toLogin')}
        </ButtonLink>
      </AuthLayout>
    );

  return (
    <AuthLayout
      title={t('signUp.title')}
      subtitle={t('signUp.subtitle')}
      footer={
        <Link to="/login" className="text-center text-[13.5px]">
          {t('signUp.haveAccount')}
        </Link>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => void form.handleSubmit((v) => signUp.mutate(v))(e)}
      >
        <Field label={t('signUp.name')} error={err('name')}>
          {(p) => <Input {...p} autoComplete="name" {...form.register('name')} />}
        </Field>
        <Field label={t('signUp.email')} error={err('email')}>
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
        <Field label={t('signUp.password')} hint={t('signUp.passwordHint')} error={err('password')}>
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
        {/* rawasi:feature organizations */}
        <Field
          label={t('signUp.organizationName')}
          hint={t('signUp.organizationHint')}
          error={err('organizationName')}
        >
          {(p) => (
            <Input {...p} autoComplete="organization" {...form.register('organizationName')} />
          )}
        </Field>
        {/* rawasi:end organizations */}
        <Field
          label={`${t('signUp.mobile')} ${t('common.optional')}`}
          hint={t('signUp.mobileHint')}
          error={err('mobile')}
        >
          {(p) => (
            <Input
              {...p}
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="tel"
              placeholder="05xxxxxxxx"
              className="text-end"
              {...form.register('mobile')}
            />
          )}
        </Field>
        <FormError error={signUp.error} />
        <Button type="submit" busy={signUp.isPending} className="min-h-12">
          {t('signUp.submit')}
        </Button>
      </form>
    </AuthLayout>
  );
}
