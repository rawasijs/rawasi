import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { isSaudiMobile } from '@rawasi/shared';
import { api, session } from '@/api/client';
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
  password: z.string().min(MIN_PASSWORD, 'users.form.shortPassword'),
  mobile: z
    .string()
    .trim()
    .refine((m) => m === '' || isSaudiMobile(m), 'users.form.invalidMobile'),
});
type Values = z.infer<typeof schema>;

/**
 * An invitation's link (`/invite#<token>`: after `#`, so the token never reaches a server's logs):
 * whose invitation it is and to which organization. Someone new writes a name and a password, and
 * accepting signs them straight in; someone with an account just joins.
 */
export function InvitePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { status } = useSession();
  const token = useLocation().hash.slice(1);
  const preview = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => api.invitations.preview(token),
    enabled: token.length > 0,
    retry: false,
  });
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', password: '', mobile: '' },
  });
  const accept = useMutation({
    mutationFn: async (v: Values) => {
      const { email } = await api.invitations.accept({
        token,
        name: v.name,
        password: v.password,
        ...(v.mobile ? { mobile: v.mobile } : {}),
      });
      return api.auth.login({ email, password: v.password, device: thisDevice() });
    },
    onSuccess: (s) => {
      session.start(s);
      void navigate('/', { replace: true });
    },
  });
  const join = useMutation({
    mutationFn: () => api.invitations.accept({ token }),
    onSuccess: async ({ organization }) => {
      // Signed in already: the organization shows in my list, and I act in it.
      if (status === 'signed-in') {
        session.setUser(await api.auth.me());
        session.chooseOrganization(organization.id);
        void navigate('/', { replace: true });
      } else {
        void navigate('/login', {
          replace: true,
          state: { notice: t('invite.joined', { organization: organization.name }) },
        });
      }
    },
  });
  const err = (name: keyof Values) => {
    const m = form.formState.errors[name]?.message;
    return m ? t(m as 'users.form.shortName') : fieldError(accept.error, name);
  };

  if (token && preview.isPending)
    return (
      <AuthLayout title={t('invite.title')}>
        <Skeleton rows={3} />
      </AuthLayout>
    );
  if (!token || preview.isError)
    return (
      <AuthLayout title={t('invite.invalidTitle')} subtitle={t('invite.invalidText')}>
        <ButtonLink to="/login" variant="secondary">
          {t('invite.toLogin')}
        </ButtonLink>
      </AuthLayout>
    );

  const organization = preview.data?.organization.name ?? '';
  if (preview.data?.hasAccount)
    return (
      <AuthLayout
        title={t('invite.joinTitle', { organization })}
        subtitle={t('invite.joinText', { email: preview.data.email })}
      >
        <FormError error={join.error} />
        <Button busy={join.isPending} className="min-h-12" onClick={() => join.mutate()}>
          {t('invite.join')}
        </Button>
      </AuthLayout>
    );
  return (
    <AuthLayout
      title={t('invite.title')}
      subtitle={t('invite.subtitle', { email: preview.data?.email ?? '', organization })}
    >
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => void form.handleSubmit((v) => accept.mutate(v))(e)}
      >
        <Field label={t('invite.name')} error={err('name')}>
          {(p) => <Input {...p} autoComplete="name" {...form.register('name')} />}
        </Field>
        <Field label={t('invite.password')} hint={t('invite.passwordHint')} error={err('password')}>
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
        <Field
          label={`${t('invite.mobile')} ${t('common.optional')}`}
          hint={t('invite.mobileHint')}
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
        <FormError error={accept.error} />
        <Button type="submit" busy={accept.isPending} className="min-h-12">
          {t('invite.submit')}
        </Button>
      </form>
    </AuthLayout>
  );
}
