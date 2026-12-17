import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { Organization } from '@starter/api-types';
import { api, session } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input, Select } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { useActiveOrganization } from './useOrganization';

const LOCALES = ['ar', 'en'] as const;
type OrgLocale = (typeof LOCALES)[number];
const toLocale = (value: string): OrgLocale => LOCALES.find((l) => l === value) ?? 'ar';

/** Reads who I am again (my organizations changed), and acts in `organizationId` if given. */
async function reloadMe(organizationId?: string) {
  session.setUser(await api.auth.me());
  if (organizationId) session.chooseOrganization(organizationId);
}

/**
 * The organization the person acts in: its name and official details (its owners and managers
 * change them), leaving it, and making another (while the app takes sign-ups).
 */
export function OrganizationPage() {
  const { t } = useTranslation();
  const { active } = useActiveOrganization();
  const q = useQuery({
    queryKey: keys.organization,
    queryFn: api.organization.get,
    enabled: active !== null,
  });

  return (
    <>
      <PageHeader title={t('organization.title')} subtitle={t('organization.subtitle')} />
      {!active ? (
        <Card>
          <EmptyState>
            <span className="flex flex-col gap-1">
              <span className="font-semibold text-ink">{t('organization.none.title')}</span>
              {t('organization.none.text')}
            </span>
          </EmptyState>
        </Card>
      ) : q.isPending ? (
        <Skeleton rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <DetailsCard key={q.data.updatedAt} organization={q.data} />
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            <LeaveCard organization={q.data} />
          </div>
        </div>
      )}
      <NewOrganizationCard />
    </>
  );
}

function DetailsCard({ organization }: { organization: Organization }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [values, setValues] = useState({
    name: organization.name,
    locale: toLocale(organization.locale),
    crNumber: organization.crNumber ?? '',
    vatNumber: organization.vatNumber ?? '',
  });
  const save = useMutation({
    mutationFn: () =>
      api.organization.update({
        name: values.name.trim(),
        locale: values.locale,
        crNumber: values.crNumber.trim() || null,
        vatNumber: values.vatNumber.trim() || null,
      }),
    onSuccess: async () => {
      void client.invalidateQueries({ queryKey: keys.organization });
      // Its name shows in the menu and on the first page.
      await reloadMe().catch(() => undefined);
      toast(t('organization.saved'));
    },
  });
  const readOnly = !can('organization:update');
  const err = (field: string) => fieldError(save.error, field);

  return (
    <Card className="min-w-0 flex-[999_1_480px]" aria-labelledby="organization-details">
      <CardHeader
        id="organization-details"
        title={organization.name}
        aside={
          <span className="text-[13px] text-faint">
            {t('organization.members', { count: organization.membersCount })}
          </span>
        }
      />
      <form
        noValidate
        className="flex flex-col gap-3.5 px-4 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label={t('organization.name')} error={err('name')}>
          {(p) => (
            <Input
              {...p}
              disabled={readOnly}
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
            />
          )}
        </Field>
        <Field label={t('organization.locale')} hint={t('organization.localeHint')}>
          {(p) => (
            <Select
              {...p}
              disabled={readOnly}
              value={values.locale}
              onChange={(e) => setValues({ ...values, locale: toLocale(e.target.value) })}
            >
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {t(`organization.locales.${l}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="flex flex-wrap gap-3.5">
          <Field
            className="flex-[1_1_200px]"
            label={`${t('organization.crNumber')} ${t('common.optional')}`}
            hint={t('organization.crHint')}
            error={err('crNumber')}
          >
            {(p) => (
              <Input
                {...p}
                disabled={readOnly}
                dir="ltr"
                inputMode="numeric"
                className="text-end"
                value={values.crNumber}
                onChange={(e) => setValues({ ...values, crNumber: e.target.value })}
              />
            )}
          </Field>
          <Field
            className="flex-[1_1_200px]"
            label={`${t('organization.vatNumber')} ${t('common.optional')}`}
            hint={t('organization.vatHint')}
            error={err('vatNumber')}
          >
            {(p) => (
              <Input
                {...p}
                disabled={readOnly}
                dir="ltr"
                inputMode="numeric"
                className="text-end"
                value={values.vatNumber}
                onChange={(e) => setValues({ ...values, vatNumber: e.target.value })}
              />
            )}
          </Field>
        </div>
        <FormError error={save.error} />
        {!readOnly && (
          <Button type="submit" busy={save.isPending} disabled={values.name.trim().length < 2}>
            {t('common.save')}
          </Button>
        )}
      </form>
    </Card>
  );
}

/** Leaving: the API keeps one owner at least. */
function LeaveCard({ organization }: { organization: Organization }) {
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
    <Card className="p-4">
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
    </Card>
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
    <Card className="max-w-xl" aria-labelledby="organization-new">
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
        <Field label={t('organization.name')} error={fieldError(create.error, 'name')}>
          {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <FormError error={create.error} />
        <Button type="submit" icon="plus" busy={create.isPending} disabled={name.trim().length < 2}>
          {t('organization.create.submit')}
        </Button>
      </form>
    </Card>
  );
}
