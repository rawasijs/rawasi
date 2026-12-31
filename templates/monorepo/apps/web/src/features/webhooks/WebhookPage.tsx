import { useState } from 'react';
import { isHttpError } from '@rawasi/http';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { CreateWebhook, Webhook, WebhookKind, WebhookWithSecret } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, ButtonLink } from '@/components/Button';
import { CopyField } from '@/components/CopyField';
import { ConfirmDialog } from '@/components/Dialog';
import { Card, PageHeader } from '@/components/Layout';
import { useFromPage } from '@/components/records/address';
import { checkWith } from '@/components/records/checkWith';
import { SwitchField, TextField } from '@/components/records/fields';
import {
  AboutCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { StateChip } from './state';
import { useProblem } from './useProblem';

type Values = CreateWebhook & { isActive: boolean };
type Saved = Webhook & Partial<Pick<WebhookWithSecret, 'secret'>>;

const check = checkWith(
  z.object({
    name: z.string().trim().min(1, 'common.required').max(100),
    url: z
      .string()
      .trim()
      .regex(/^https?:\/\/\S+$/, 'webhooks.badUrl')
      .max(1000),
    events: z.array(z.string()).min(1, 'webhooks.noEvents'),
    isActive: z.boolean(),
  }),
);

/** One system: its address, what it is told of, and whether it takes it. */
export function WebhookPage() {
  const { t } = useTranslation();
  const kinds = useQuery({
    queryKey: [...keys.webhooks, 'kinds'],
    queryFn: () => api.webhooks.kinds(),
  });
  return (
    <OpenRecord<Webhook>
      queryKey={keys.webhooks}
      read={api.webhooks.get}
      back={{ to: '/webhooks', label: t('webhooks.title') }}
    >
      {(row, back) =>
        kinds.isError ? (
          <ErrorState error={kinds.error} onRetry={() => void kinds.refetch()} />
        ) : kinds.data ? (
          <System row={row} back={back} kinds={kinds.data} />
        ) : (
          <Skeleton rows={6} />
        )
      }
    </OpenRecord>
  );
}

function System({
  row,
  back,
  kinds,
}: {
  row: Webhook | undefined;
  back: ListLink;
  kinds: WebhookKind[];
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [secret, setSecret] = useState<string>();
  const fromHere = useFromPage(row?.name ?? '');
  const form = useRecord<Values, Values, Saved>({
    row,
    start: (w) => ({
      ...{ name: w?.name ?? '', url: w?.url ?? '', isActive: w?.isActive ?? true },
      events: [...(w?.events ?? [])].sort(),
    }),
    check,
    create: ({ isActive: _, ...body }) => api.webhooks.create(body),
    update: (id, body) => api.webhooks.update(id, body),
    queryKey: keys.webhooks,
    onSaved: row ? () => undefined : (made) => setSecret(made.secret),
  });
  if (secret) return <SecretMade secret={secret} back={back} />;
  const editable = can(row ? 'webhooks:update' : 'webhooks:create');
  return (
    <RecordPage
      resource="webhooks"
      queryKey={keys.webhooks}
      row={row}
      form={form}
      back={back}
      title={row?.name ?? t('webhooks.add')}
      mark={row && <StateChip webhook={row} />}
      actions={
        row && (
          <ButtonLink
            to={`/webhooks/${row.id}/deliveries`}
            state={fromHere}
            variant="secondary"
            icon="history"
          >
            {t('webhooks.deliveries.title')}
          </ButtonLink>
        )
      }
      submit={t('webhooks.add')}
      remove={
        row && {
          run: () => api.webhooks.remove(row.id),
          title: t('records.removeTitle', { name: row.name }),
          text: t('webhooks.removeText'),
        }
      }
      aside={
        row && (
          <AboutCard row={row} facts={[]}>
            {row.pausedAt && (
              <p className="text-[13.5px] text-danger">{t('webhooks.pausedText')}</p>
            )}
            {editable && <Tries webhook={row} onSecret={setSecret} />}
          </AboutCard>
        )
      }
    >
      <FormSection title={t('records.details')}>
        <TextField
          form={form}
          name="name"
          label={t('webhooks.name')}
          placeholder={t('webhooks.namePlaceholder')}
          maxLength={100}
        />
        <TextField
          form={{
            ...form,
            // Refused by the API, in words of ours.
            error: (field) =>
              field === 'url' &&
              isHttpError(form.failure) &&
              form.failure.code === 'WEBHOOK_URL_REFUSED'
                ? t('errors.WEBHOOK_URL_REFUSED')
                : form.error(field),
          }}
          name="url"
          ltr
          label={t('webhooks.url')}
          hint={t('webhooks.urlHint')}
          placeholder="https://"
          maxLength={1000}
        />
        {row && (
          <SwitchField
            form={form}
            name="isActive"
            label={t('webhooks.active')}
            hint={t('webhooks.activeHint')}
          />
        )}
      </FormSection>
      <Events
        kinds={kinds}
        chosen={form.values.events}
        editable={editable}
        error={form.error('events')}
        onChange={(events) => form.set('events', events.sort())}
      />
    </RecordPage>
  );
}

/** What it is told of, a kind of record under another. */
function Events({
  kinds,
  chosen,
  editable,
  error,
  onChange,
}: {
  kinds: WebhookKind[];
  chosen: string[];
  editable: boolean;
  error: string | undefined;
  onChange: (events: string[]) => void;
}) {
  const { t } = useTranslation();
  return (
    <Card as="section" aria-labelledby="webhook-events" className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <h2 id="webhook-events" className="font-display text-[16.5px] font-semibold">
          {t('webhooks.events')}
        </h2>
        <p className="text-[13.5px] text-muted">{t('webhooks.eventsHint')}</p>
      </div>
      {kinds.length === 0 && <p className="text-muted">{t('webhooks.noKinds')}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {kinds.map((k) => (
          <fieldset key={k.resource} disabled={!editable} className="min-w-0">
            <legend className="mb-1 font-semibold">{k.label}</legend>
            {k.events.map((e) => (
              <label key={e.name} className="flex min-h-9 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  className="size-4 accent-brand"
                  checked={chosen.includes(e.name)}
                  onChange={(x) =>
                    onChange(
                      x.target.checked ? [...chosen, e.name] : chosen.filter((c) => c !== e.name),
                    )
                  }
                />
                {e.label}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}

/** Trying it, as it is saved, and changing what it is signed with. */
function Tries({ webhook, onSecret }: { webhook: Webhook; onSecret: (secret: string) => void }) {
  const { t } = useTranslation();
  const why = useProblem();
  const [asking, setAsking] = useState(false);
  const test = useMutation({ mutationFn: () => api.webhooks.test(webhook.id) });
  const renew = useMutation({
    mutationFn: () => api.webhooks.newSecret(webhook.id),
    onSuccess: ({ secret }) => onSecret(secret),
  });
  return (
    <div className="flex flex-col items-start gap-2.5">
      <Button variant="secondary" icon="play" busy={test.isPending} onClick={() => test.mutate()}>
        {t('webhooks.test')}
      </Button>
      {test.data && (
        <p role="status" className={`text-[13.5px] ${test.data.ok ? 'text-brand' : 'text-danger'}`}>
          {test.data.ok
            ? t('webhooks.testOk')
            : t('webhooks.testFailed', { problem: why(test.data.problem, test.data.statusCode) })}
        </p>
      )}
      <FormError error={test.error} />
      <Button variant="ghost" icon="key" onClick={() => setAsking(true)}>
        {t('webhooks.newSecret')}
      </Button>
      <ConfirmDialog
        open={asking}
        title={t('webhooks.newSecretTitle')}
        text={t('webhooks.newSecretText')}
        confirm={t('webhooks.newSecretConfirm')}
        busy={renew.isPending}
        error={renew.error}
        onConfirm={() => renew.mutate()}
        onClose={() => setAsking(false)}
      />
    </div>
  );
}

/** What it is signed with, this once: it is kept sealed. */
function SecretMade({ secret, back }: { secret: string; back: ListLink }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('webhooks.secret')} />
      <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
        <CopyField value={secret} label={t('webhooks.secret')} />
        <p className="text-[13.5px] text-muted">{t('webhooks.secretText')}</p>
        <ButtonLink to={back.to} state={back.state} className="self-start">
          {t('common.done')}
        </ButtonLink>
      </Card>
    </>
  );
}
