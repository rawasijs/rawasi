import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { RoleOption } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { Field, Input } from '@/components/Field';
import { Panel } from '@/components/Panel';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'auth.required')
    .pipe(z.email({ error: 'auth.invalidEmail' })),
});
type Values = z.infer<typeof schema>;

/**
 * Invite someone by email into the organization, with a role (its default one if none): someone
 * new writes their name and chooses a password; someone with an account just joins.
 */
export function InviteForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [role, setRole] = useState<RoleOption | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '' } });
  const invite = useMutation({
    mutationFn: (v: Values) =>
      api.invitations.invite({ email: v.email, roleId: role?.id, locale: LOCALE }),
    onSuccess: (inv) => {
      void client.invalidateQueries({ queryKey: keys.invitations });
      toast(
        inv.sentAt
          ? t('invitations.form.sent', { email: inv.email })
          : t('invitations.form.notSent'),
      );
      onClose();
    },
  });
  const err = (field: keyof Values) => {
    const m = form.formState.errors[field]?.message;
    return m ? t(m as 'auth.required') : fieldError(invite.error, field);
  };

  return (
    <Panel title={t('invitations.form.title')} onClose={onClose}>
      <p className="text-sm text-muted">{t('invitations.form.text')}</p>
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => void form.handleSubmit((v) => invite.mutate(v))(e)}
      >
        <Field label={t('invitations.form.email')} error={err('email')}>
          {(p) => (
            <Input
              {...p}
              type="email"
              dir="ltr"
              autoComplete="off"
              className="text-end"
              {...form.register('email')}
            />
          )}
        </Field>
        <Combobox<RoleOption>
          label={t('invitations.form.role')}
          value={role?.id ?? null}
          valueLabel={role?.name}
          placeholder={t('members.defaultRole')}
          searchPlaceholder={t('members.roleSearch')}
          onChange={setRole}
          fetchPage={(p) => api.roles.lookup({ ...p, includeIds: p.includeIds?.join(',') })}
          getId={(r) => r.id}
          render={(r) => ({ primary: r.name })}
          error={fieldError(invite.error, 'roleId')}
        />
        <FormError error={invite.error} />
        <Button type="submit" icon="mail" busy={invite.isPending}>
          {t('invitations.form.submit')}
        </Button>
      </form>
    </Panel>
  );
}
