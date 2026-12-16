import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { Card, CardHeader } from '@/components/Layout';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

const MIN_PASSWORD = 8;

const schema = z.object({
  currentPassword: z.string().min(1, 'auth.required'),
  newPassword: z.string().min(MIN_PASSWORD, 'users.form.shortPassword'),
});
type Values = z.infer<typeof schema>;

/** My new password, with my current one; my other devices are signed out. */
export function PasswordCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });
  const change = useMutation({
    mutationFn: (v: Values) => api.auth.password.change(v),
    onSuccess: () => {
      form.reset();
      void client.invalidateQueries({ queryKey: keys.sessions });
      toast(t('account.password.done'));
    },
  });
  const err = (name: keyof Values) => {
    const m = form.formState.errors[name]?.message;
    return m ? t(m as 'auth.required') : fieldError(change.error, name);
  };

  return (
    <Card aria-labelledby="password-title">
      <CardHeader id="password-title" title={t('account.password.title')} />
      <form
        noValidate
        className="flex flex-col gap-3.5 px-4 pb-4"
        onSubmit={(e) => void form.handleSubmit((v) => change.mutate(v))(e)}
      >
        <Field label={t('account.password.current')} error={err('currentPassword')}>
          {(p) => (
            <Input
              {...p}
              type="password"
              dir="ltr"
              autoComplete="current-password"
              className="text-end"
              {...form.register('currentPassword')}
            />
          )}
        </Field>
        <Field
          label={t('account.password.new')}
          hint={t('account.password.hint')}
          error={err('newPassword')}
        >
          {(p) => (
            <Input
              {...p}
              type="password"
              dir="ltr"
              autoComplete="new-password"
              className="text-end"
              {...form.register('newPassword')}
            />
          )}
        </Field>
        <FormError
          error={change.error && !fieldError(change.error, 'currentPassword') ? change.error : null}
        />
        <Button type="submit" busy={change.isPending} className="self-start">
          {t('account.password.submit')}
        </Button>
      </form>
    </Card>
  );
}
