import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { PlatformOrganization } from '@starter/api-types';
import { activeTone, LOCALE } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { checkWith } from '@/components/records/checkWith';
import { TextField } from '@/components/records/fields';
import {
  AboutCard,
  AsideCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { useToast } from '@/components/useToast';

const start = (o: PlatformOrganization | undefined) => ({ name: o?.name ?? '', ownerEmail: '' });
const name = z.string().trim().min(2, 'users.form.shortName');
const checkNew = checkWith(
  z.object({
    name,
    ownerEmail: z
      .string()
      .trim()
      .min(1, 'auth.required')
      .pipe(z.email({ error: 'auth.invalidEmail' })),
  }),
);
const checkSaved = checkWith(z.object({ name, ownerEmail: z.string() }));

/**
 * One organization, for the people who run the app: its name and owners, and suspending it. A new
 * one gets its first roles, and its owner's email joins it (an account already there) or is
 * invited (someone new).
 */
export function PlatformOrganizationPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.organizations}
      read={api.platform.organizations.get}
      back={{ to: '/platform/organizations', label: t('platform.organizations.title') }}
    >
      {(organization, back) => <OrganizationRecord organization={organization} back={back} />}
    </OpenRecord>
  );
}

function OrganizationRecord({
  organization: o,
  back,
}: {
  organization: PlatformOrganization | undefined;
  back: ListLink;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const form = useRecord({
    row: o,
    start,
    check: o ? checkSaved : checkNew,
    create: (body) => api.platform.organizations.create({ ...body, locale: LOCALE }),
    update: (id, body) => api.platform.organizations.update(id, { name: body.name }),
    queryKey: keys.organizations,
  });
  return (
    <RecordPage
      resource="organizations"
      queryKey={keys.organizations}
      row={o}
      form={form}
      back={back}
      title={o?.name ?? t('platform.organizations.add')}
      mark={
        o && (
          <Chip tone={activeTone(o.isActive)}>
            {t(
              o.isActive
                ? 'platform.organizations.status.active'
                : 'platform.organizations.status.inactive',
            )}
          </Chip>
        )
      }
      subtitle={o ? undefined : t('platform.organizations.form.text')}
      actions={o && can('organizations:update') && <Suspend organization={o} />}
      submit={t('platform.organizations.form.submit')}
      aside={
        o && (
          <>
            <AsideCard title={t('platform.organizations.owners')}>
              {o.owners.map((owner) => (
                <span key={owner.email} className="flex flex-col">
                  <span className="font-medium">{owner.name}</span>
                  <a href={`mailto:${owner.email}`} className="text-sm text-brand">
                    <bdi dir="ltr">{owner.email}</bdi>
                  </a>
                </span>
              ))}
            </AsideCard>
            <AboutCard
              row={o}
              facts={[
                [t('platform.organizations.members'), String(o.membersCount)],
                [t('organization.locale'), t(`organization.locales.${o.locale}`)],
                [t('organization.crNumber'), o.crNumber],
                [t('organization.vatNumber'), o.vatNumber],
              ]}
            />
          </>
        )
      }
    >
      <FormSection title={t('records.details')}>
        <TextField form={form} name="name" label={t('platform.organizations.form.name')} />
        {!o && (
          <TextField
            form={form}
            name="ownerEmail"
            label={t('platform.organizations.form.ownerEmail')}
            type="email"
            autoComplete="off"
            ltr
          />
        )}
      </FormSection>
    </RecordPage>
  );
}

/** Keeps an organization's people out, after asking; or lets them in again. */
function Suspend({ organization: o }: { organization: PlatformOrganization }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const setActive = useMutation({
    mutationFn: (isActive: boolean) => api.platform.organizations.update(o.id, { isActive }),
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: keys.organizations });
      toast(
        t(
          saved.isActive ? 'platform.organizations.activated' : 'platform.organizations.suspended',
          { name: saved.name },
        ),
      );
      setAsking(false);
    },
    onError: () => setAsking(true),
  });
  return (
    <>
      <Button
        variant="secondary"
        busy={setActive.isPending}
        onClick={() => {
          setActive.reset();
          if (o.isActive) setAsking(true);
          else setActive.mutate(true);
        }}
      >
        {t(o.isActive ? 'platform.organizations.suspend' : 'platform.organizations.activate')}
      </Button>
      <ConfirmDialog
        open={asking}
        title={t(
          o.isActive
            ? 'platform.organizations.suspendDialog.title'
            : 'platform.organizations.activateLabel',
          { name: o.name },
        )}
        text={o.isActive ? t('platform.organizations.suspendDialog.text') : ''}
        confirm={t(
          o.isActive
            ? 'platform.organizations.suspendDialog.confirm'
            : 'platform.organizations.activate',
        )}
        busy={setActive.isPending}
        error={setActive.error}
        onConfirm={() => setActive.mutate(!o.isActive)}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
