import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { LOCALE } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { checkWith } from '@/components/records/checkWith';
import { LookupField, TextField } from '@/components/records/fields';
import { FormSection, RecordPage } from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';

const start = () => ({ email: '', roleId: '' });
const check = checkWith(
  z.object({
    email: z
      .string()
      .trim()
      .min(1, 'auth.required')
      .pipe(z.email({ error: 'auth.invalidEmail' })),
    roleId: z.string().transform((id) => id || undefined),
  }),
);

/**
 * Invite someone by email into the organization, with a role (its default one if none): someone
 * new writes their name and chooses a password; someone with an account just joins.
 */
export function InvitePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const form = useRecord({
    row: undefined,
    start,
    check,
    create: (body) => api.invitations.invite({ ...body, locale: LOCALE }),
    queryKey: keys.invitations,
    saved: (i) =>
      i.sentAt ? t('invitations.form.sent', { email: i.email }) : t('invitations.form.notSent'),
    // It has no page: it is sent again or cancelled in the list of them, under the people.
    onSaved: () => void navigate('/members'),
  });
  return (
    <RecordPage
      resource="members"
      queryKey={keys.invitations}
      row={undefined}
      form={form}
      back={{ to: '/members', label: t('members.title') }}
      title={t('invitations.form.title')}
      subtitle={t('invitations.form.text')}
      submit={t('invitations.form.submit')}
      again={t('invitations.form.again')}
    >
      <FormSection>
        <TextField
          form={form}
          name="email"
          label={t('invitations.form.email')}
          type="email"
          autoComplete="off"
          ltr
        />
        <LookupField
          form={form}
          name="roleId"
          label={t('invitations.form.role')}
          resource="roles"
          none={t('members.defaultRole')}
        />
      </FormSection>
    </RecordPage>
  );
}
