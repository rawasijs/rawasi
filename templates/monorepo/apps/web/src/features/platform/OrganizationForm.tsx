import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { LOCALE } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { Panel } from '@/components/Panel';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

const schema = z.object({
  name: z.string().trim().min(2, 'users.form.shortName'),
  ownerEmail: z
    .string()
    .trim()
    .min(1, 'auth.required')
    .pipe(z.email({ error: 'auth.invalidEmail' })),
});
type Values = z.infer<typeof schema>;

/**
 * A new organization, taken on by the people who run the app: its first roles are made, and the
 * owner's email joins it (an account already there) or is invited (someone new).
 */
export function OrganizationForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', ownerEmail: '' },
  });
  const create = useMutation({
    mutationFn: (v: Values) =>
      api.platform.organizations.create({ name: v.name, ownerEmail: v.ownerEmail, locale: LOCALE }),
    onSuccess: (o) => {
      void client.invalidateQueries({ queryKey: keys.organizations });
      toast(t('platform.organizations.form.created', { name: o.name }));
      onClose();
    },
  });
  const err = (field: keyof Values) => {
    const m = form.formState.errors[field]?.message;
    return m ? t(m as 'auth.required') : fieldError(create.error, field);
  };

  return (
    <Panel title={t('platform.organizations.form.title')} onClose={onClose}>
      <p className="text-sm text-muted">{t('platform.organizations.form.text')}</p>
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => void form.handleSubmit((v) => create.mutate(v))(e)}
      >
        <Field label={t('platform.organizations.form.name')} error={err('name')}>
          {(p) => <Input {...p} {...form.register('name')} />}
        </Field>
        <Field label={t('platform.organizations.form.ownerEmail')} error={err('ownerEmail')}>
          {(p) => (
            <Input
              {...p}
              type="email"
              dir="ltr"
              autoComplete="off"
              className="text-end"
              {...form.register('ownerEmail')}
            />
          )}
        </Field>
        <FormError error={create.error} />
        <Button type="submit" icon="plus" busy={create.isPending}>
          {t('platform.organizations.form.submit')}
        </Button>
      </form>
    </Panel>
  );
}
