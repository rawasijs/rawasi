import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import type { Organization } from '@starter/api-types';
import { api, session } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { checkWith } from '@/components/records/checkWith';
import { ChoiceField, TextField } from '@/components/records/fields';
import { AboutCard, FormSection, RecordPage } from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';
import { fieldError } from '@/lib/errors';
import { useActiveOrganization } from './useOrganization';

const LOCALES = ['ar', 'en'] as const;

/** Reads who I am again (my organizations changed), and acts in `organizationId` if given. */
async function reloadMe(organizationId?: string) {
  session.setUser(await api.auth.me());
  if (organizationId) session.chooseOrganization(organizationId);
}

const start = (o: Organization | undefined) => ({
  name: o?.name ?? '',
  locale: o?.locale ?? 'ar',
  crNumber: o?.crNumber ?? '',
  vatNumber: o?.vatNumber ?? '',
});
const check = checkWith(
  z.object({
    name: z.string().trim().min(2, 'users.form.shortName'),
    locale: z.enum(['ar', 'en']),
    crNumber: z.string().trim(),
    vatNumber: z.string().trim(),
  }),
);

/**
 * The organization the person acts in: its name and official details (its owners and managers
 * change them), leaving it, and making another (while the app takes sign-ups).
 */
export function OrganizationPage() {
  const { active } = useActiveOrganization();
  const q = useQuery({
    queryKey: keys.organization,
    queryFn: api.organization.get,
    enabled: active !== null,
  });
  return (
    <>
      {active && q.data ? (
        <Details key={q.data.id} organization={q.data} />
      ) : (
        <Without>
          {!active ? undefined : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <Skeleton rows={4} />
          )}
        </Without>
      )}
      <NewOrganizationCard />
    </>
  );
}

/** The page before its details are here (`children`), or for someone in no organization. */
function Without({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader
        back={useBackToSettings()}
        title={t('organization.title')}
        subtitle={t('organization.subtitle')}
      />
      <Card>
        {children ?? (
          <EmptyState icon="building">
            <span className="flex flex-col gap-1">
              <span className="font-semibold text-ink">{t('organization.none.title')}</span>
              {t('organization.none.text')}
            </span>
          </EmptyState>
        )}
      </Card>
    </>
  );
}

function Details({ organization: o }: { organization: Organization }) {
  const { t } = useTranslation();
  const form = useRecord({
    row: o,
    start,
    check,
    update: async (_, body) => {
      const saved = await api.organization.update({
        ...body,
        crNumber: body.crNumber || null,
        vatNumber: body.vatNumber || null,
      });
      // Its name shows in the menu and on the first page.
      await reloadMe().catch(() => undefined);
      return saved;
    },
    queryKey: keys.organization,
    saved: () => t('organization.saved'),
  });
  return (
    <RecordPage
      resource="organization"
      queryKey={keys.organization}
      row={o}
      form={form}
      back={useBackToSettings()}
      title={t('organization.title')}
      subtitle={t('organization.subtitle')}
      actions={<Leave organization={o} />}
      aside={
        <AboutCard
          row={o}
          facts={[[t('members.title'), t('organization.members', { count: o.membersCount })]]}
        />
      }
    >
      <FormSection title={o.name}>
        <TextField form={form} name="name" label={t('organization.name')} />
        <ChoiceField
          form={form}
          name="locale"
          label={t('organization.locale')}
          hint={t('organization.localeHint')}
          options={LOCALES.map((l) => ({ value: l, label: t(`organization.locales.${l}`) }))}
        />
        <TextField
          form={form}
          name="crNumber"
          label={t('organization.crNumber')}
          hint={t('organization.crHint')}
          optional
          numeric
        />
        <TextField
          form={form}
          name="vatNumber"
          label={t('organization.vatNumber')}
          hint={t('organization.vatHint')}
          optional
          numeric
        />
      </FormSection>
    </RecordPage>
  );
}

/** Leaving: the API keeps one owner at least. */
function Leave({ organization }: { organization: Organization }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const leave = useMutation({
    mutationFn: async () => {
      await api.organization.leave(organization.id);
      await reloadMe();
    },
    onSuccess: () => {
      client.clear();
      toast(t('organization.leave.done', { name: organization.name }));
      void navigate('/');
    },
  });
  return (
    <>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        {t('organization.leave.button')}
      </Button>
      <ConfirmDialog
        open={asking}
        title={t('organization.leave.title', { name: organization.name })}
        text={t('organization.leave.text')}
        confirm={t('organization.leave.confirm')}
        busy={leave.isPending}
        error={leave.error}
        onConfirm={() => leave.mutate()}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

/** Another organization of one's own: only while the app takes sign-ups (the API decides). */
function NewOrganizationCard() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const signUp = useQuery({
    queryKey: keys.signUp,
    queryFn: api.auth.signUpStatus,
    staleTime: Infinity,
  });
  const [name, setName] = useState('');
  const create = useMutation({
    mutationFn: async () => {
      const made = await api.organization.create({ name: name.trim() });
      await reloadMe(made.id);
      return made;
    },
    onSuccess: (made) => {
      client.clear();
      toast(t('organization.create.created', { name: made.name }));
      void navigate('/');
    },
  });
  if (!signUp.data?.open) return null;
  return (
    <Card aria-labelledby="organization-new">
      <CardHeader id="organization-new" title={t('organization.create.title')} />
      <form
        noValidate
        className="flex flex-col gap-3.5 px-4 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length >= 2) create.mutate();
        }}
      >
        <p className="text-sm text-muted">{t('organization.create.text')}</p>
        <div className="flex flex-wrap items-end gap-3">
          <Field
            label={t('organization.name')}
            error={fieldError(create.error, 'name')}
            className="flex-[1_1_260px]"
          >
            {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Button
            type="submit"
            icon="plus"
            busy={create.isPending}
            disabled={name.trim().length < 2}
          >
            {t('organization.create.submit')}
          </Button>
        </div>
        <FormError error={create.error} />
      </form>
    </Card>
  );
}
