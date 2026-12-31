import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import type { UpdateMarketingConnection } from '@starter/api-types';
import { ago, COMMA, quoted, whole } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { Facts } from '@/components/Facts';
import { Field, Input } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { SwitchField, TextField } from '@/components/records/fields';
import {
  AsideCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { NotFoundPage } from '@/features/NotFoundPage';
import { errorMessage } from '@/lib/errors';
import {
  CONNECTIONS,
  CONNECTIONS_KEY,
  DELIVERIES,
  ownProblem,
  PROVIDERS,
  readConnection,
  statusOf,
  type Connection,
} from './connection';

const start = (c: Connection | undefined) => ({
  enabled: c?.enabled ?? false,
  // What is kept never leaves the API: only a new one is typed here.
  secret: '',
  testCode: c?.testCode ?? '',
  url: c?.url ?? '',
});
type Values = ReturnType<typeof start>;

/** One ad platform: its token, whether it is told, a try of it, and how telling it goes. */
export function ConnectionPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  // Its token forgotten, the form begins again on what is left.
  const [begun, setBegun] = useState(0);
  if (!PROVIDERS.some((p) => p === id)) return <NotFoundPage />;
  return (
    <OpenRecord
      queryKey={CONNECTIONS_KEY}
      read={readConnection}
      back={{ to: CONNECTIONS, label: t('marketing.connections.title') }}
    >
      {(connection, back) =>
        connection && (
          <ConnectionRecord
            key={begun}
            connection={connection}
            back={back}
            onForgotten={() => setBegun((n) => n + 1)}
          />
        )
      }
    </OpenRecord>
  );
}

function ConnectionRecord({
  connection: c,
  back,
  onForgotten,
}: {
  connection: Connection;
  back: ListLink;
  onForgotten: () => void;
}) {
  const { t } = useTranslation();
  const { provider } = c;
  const isWebhook = provider === 'webhook';
  const name = t(`marketing.connections.providers.${provider}.name`);
  const status = statusOf(c);
  const form = useRecord({
    row: c,
    start,
    check: (v: Values) => ({
      body: {
        enabled: v.enabled,
        ...(v.secret.trim() ? { secret: v.secret.trim() } : {}),
        ...(c.needsTestCode ? { testCode: v.testCode.trim() || null } : {}),
        ...(isWebhook ? { url: v.url.trim() || null } : {}),
      } satisfies UpdateMarketingConnection,
      errors: {},
    }),
    update: async (_, body) => ({
      ...(await api.marketing.connections.save(provider, body)),
      id: provider,
    }),
    queryKey: CONNECTIONS_KEY,
    saved: () => t('marketing.connections.saved', { name }),
  });
  return (
    <RecordPage
      resource="marketing"
      queryKey={CONNECTIONS_KEY}
      row={c}
      form={form}
      back={back}
      title={<bdi>{name}</bdi>}
      mark={<Chip tone={status.tone}>{t(`marketing.connections.status.${status.key}`)}</Chip>}
      subtitle={t(`marketing.connections.providers.${provider}.about`)}
      aside={
        <>
          <TryCard connection={c} name={name} dirty={form.dirty} />
          <WeekCard connection={c} />
        </>
      }
    >
      <FormSection title={t('marketing.connections.setup')}>
        {!isWebhook && <SiteCode connection={c} name={name} />}
        <SwitchField
          form={form}
          name="enabled"
          label={t('marketing.connections.enabled', { name })}
          hint={t('marketing.connections.events', {
            events: c.events.map((e) => t(`marketing.deliveries.events.${e}`)).join(COMMA),
          })}
        />
        {isWebhook && (
          <TextField
            form={form}
            name="url"
            wide
            ltr
            type="url"
            placeholder="https://"
            label={t('marketing.connections.url')}
          />
        )}
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <Field
            label={t(`marketing.connections.secret.${provider}`)}
            hint={
              c.hasSecret
                ? t('marketing.connections.kept')
                : t(`marketing.connections.secretHint.${provider}`)
            }
            error={form.error('secret')}
            className="w-full"
          >
            {(p) => (
              <Input
                {...p}
                type="password"
                dir="ltr"
                // Not a password of the person's: a browser must not fill it, or offer to keep it.
                autoComplete="new-password"
                placeholder={c.hasSecret ? '••••••••••••' : undefined}
                value={form.values.secret}
                onChange={(e) => form.set('secret', e.target.value)}
              />
            )}
          </Field>
          {c.hasSecret && <Forget connection={c} name={name} onForgotten={onForgotten} />}
        </div>
        {c.needsTestCode && (
          <TextField
            form={form}
            name="testCode"
            ltr
            optional
            placeholder="TEST12345"
            label={t('marketing.connections.testCode')}
            hint={t('marketing.connections.testCodeHint')}
          />
        )}
      </FormSection>
    </RecordPage>
  );
}

/** The site's own code of the platform: what it is told under, set with what measures visitors. */
function SiteCode({ connection: { code }, name }: { connection: Connection; name: string }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const tracking = t('settings.items.tracking.name');
  return (
    <p
      className={`col-span-full flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl px-3.5 py-2.5 text-[13.5px] ${code ? 'bg-ground text-ink-2' : 'bg-amber-soft text-ink'}`}
    >
      {!code && <Icon name="alert" size={17} className="shrink-0 text-amber" />}
      {code ? t('marketing.connections.code') : t('marketing.connections.needsCode', { name })}
      {code && (
        <bdi dir="ltr" className="font-medium break-all">
          {code}
        </bdi>
      )}
      {can('cms-tracking:view') ? (
        <Link to="/cms/tracking" className="font-semibold text-brand">
          {tracking}
        </Link>
      ) : (
        !code && quoted(tracking)
      )}
    </p>
  );
}

/** Its token deleted: it is told of nothing until another is typed. */
function Forget({
  connection: { provider },
  name,
  onForgotten,
}: {
  connection: Connection;
  name: string;
  onForgotten: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const forget = useMutation({
    mutationFn: () => api.marketing.connections.save(provider, { enabled: false, secret: null }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: CONNECTIONS_KEY });
      toast(t('marketing.connections.forget.done'));
      onForgotten();
    },
  });
  return (
    <>
      <button
        type="button"
        onClick={() => {
          forget.reset();
          setAsking(true);
        }}
        className="min-h-8 rounded-md px-1 text-[13px] font-medium text-danger hover:underline disabled:hidden"
      >
        {t('marketing.connections.forget.action')}
      </button>
      <ConfirmDialog
        open={asking}
        title={t('marketing.connections.forget.title', { name })}
        text={t('marketing.connections.forget.text')}
        confirm={t('marketing.connections.forget.confirm')}
        busy={forget.isPending}
        error={forget.error}
        onConfirm={() => forget.mutate()}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

/** One made-up event sent, and what the platform answered. */
function TryCard({
  connection: c,
  name,
  dirty,
}: {
  connection: Connection;
  name: string;
  dirty: boolean;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const test = useMutation({ mutationFn: () => api.marketing.connections.test(c.provider) });
  if (!can('marketing-connections:update')) return null;
  const waits =
    !c.ready || dirty
      ? t('marketing.connections.test.first')
      : c.needsTestCode && !c.testCode
        ? t('errors.MARKETING_TEST_CODE_NEEDED')
        : null;
  const problem = test.data && !test.data.ok ? test.data.problem : null;
  const own = ownProblem(problem);
  return (
    <AsideCard title={t('marketing.connections.test.title')}>
      <p className="text-[13.5px] text-muted">{waits ?? t('marketing.connections.test.hint')}</p>
      <Button
        variant="outline"
        icon="bolt"
        busy={test.isPending}
        disabled={waits !== null}
        onClick={() => test.mutate()}
      >
        {t('marketing.connections.test.action')}
      </Button>
      <FormError error={test.error} />
      {test.data && (
        <p
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-[13.5px] break-words ${test.data.ok ? 'bg-brand-wash text-brand' : 'bg-danger-soft text-danger'}`}
        >
          {test.data.ok
            ? t('marketing.connections.test.ok', { name })
            : t('marketing.connections.test.refused', {
                name,
                problem: own ? t(`marketing.deliveries.problems.${own}`) : (problem ?? ''),
              })}
        </p>
      )}
    </AsideCard>
  );
}

/** What it was told in the last week, and what of it did not arrive. */
function WeekCard({ connection: c }: { connection: Connection }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const retry = useMutation({
    mutationFn: () => api.marketing.connections.retry(c.provider),
    onSuccess: () => {
      toast(t('marketing.connections.week.retried'));
      return client.invalidateQueries({ queryKey: keys.marketing });
    },
    onError: (e) => toast(errorMessage(e)),
  });
  const quiet = !c.lastSentAt && !c.sent && !c.failed;
  return (
    <AsideCard title={t('marketing.connections.week.title')}>
      {quiet ? (
        <p className="text-[13.5px] text-muted">{t('marketing.connections.week.never')}</p>
      ) : (
        <Facts
          facts={[
            [t('marketing.connections.week.sent'), whole(c.sent)],
            [
              t('marketing.connections.week.failed'),
              <span key="failed" className={c.failed > 0 ? 'text-danger' : ''}>
                {whole(c.failed)}
              </span>,
            ],
            [t('marketing.connections.week.last'), c.lastSentAt && ago(c.lastSentAt)],
          ]}
        />
      )}
      {c.failed > 0 && (
        <>
          <Link
            to={`${DELIVERIES}?provider=${c.provider}&status=failed`}
            className="text-[13.5px] font-semibold text-brand"
          >
            {t('marketing.connections.week.seeFailed')}
          </Link>
          {can('marketing-connections:update') && (
            <Button variant="secondary" busy={retry.isPending} onClick={() => retry.mutate()}>
              {t('marketing.connections.week.retry')}
            </Button>
          )}
        </>
      )}
    </AsideCard>
  );
}
