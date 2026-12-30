import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { Connection, ConnectionMade, PermissionGroup } from '@starter/api-types';
import { ago, instantDate } from '@starter/shared';
import { ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CopyField } from '@/components/CopyField';
import { Card, PageHeader } from '@/components/Layout';
import { useFromPage } from '@/components/records/address';
import { checkWith } from '@/components/records/checkWith';
import { ChoiceField, TextField } from '@/components/records/fields';
import {
  AboutCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { ErrorState, Skeleton } from '@/components/States';
import { permissionsOf } from './access';
import { AccessChoice } from './AccessChoice';
import { useKind, type ProgramsKind } from './kinds';
import { useConnectInfo } from './useConnectInfo';

const DAYS = ['0', '30', '90', '365'] as const;
type Made = Connection & Partial<Pick<ConnectionMade, 'token'>>;

const check = checkWith(
  z.object({
    name: z.string().trim().min(2, 'connections.form.shortName').max(80),
    days: z.enum(DAYS),
    permissions: z.array(z.string()).min(1, 'connections.form.noAccess'),
  }),
);

/** One program: what it is called, what it may do, whom it works for; or a key for a new one. */
export function ProgramPage() {
  const { t } = useTranslation();
  const kind = useKind();
  const info = useConnectInfo(kind);
  return (
    <OpenRecord<Connection>
      queryKey={kind.queryKey}
      read={kind.api.get}
      back={{ to: kind.to, label: t(kind.title) }}
    >
      {(row, back) =>
        info.isError ? (
          <ErrorState error={info.error} onRetry={() => void info.refetch()} />
        ) : info.data ? (
          <Program kind={kind} row={row} back={back} groups={info.data.grantable} />
        ) : (
          <Skeleton rows={6} />
        )
      }
    </OpenRecord>
  );
}

function Program({
  kind,
  row,
  back,
  groups,
}: {
  kind: ProgramsKind;
  row: Connection | undefined;
  back: ListLink;
  groups: PermissionGroup[];
}) {
  const { t } = useTranslation();
  const [made, setMade] = useState<Made | null>(null);
  const fromHere = useFromPage(row?.name ?? '');
  const form = useRecord<
    { name: string; days: (typeof DAYS)[number]; permissions: string[] },
    { name: string; days: (typeof DAYS)[number]; permissions: string[] },
    Made
  >({
    row,
    start: (r) => ({
      name: r?.name ?? '',
      days: '90',
      permissions: [...(r?.permissions ?? permissionsOf('read', groups))].sort(),
    }),
    check,
    create: ({ name, permissions, days }) =>
      kind.api.create({
        name,
        permissions,
        ...(days === '0' ? {} : { days: Number(days) as 30 | 90 | 365 }),
      }),
    update: (id, { name, permissions }) => kind.api.update(id, { name, permissions }),
    queryKey: kind.queryKey,
    saved: () => t(row ? 'connections.form.saved' : 'common.created'),
    onSaved: row ? () => undefined : setMade,
  });

  if (made?.token) return <KeyMade token={made.token} back={back} />;
  const wrong = form.error('permissions');
  return (
    <RecordPage
      resource={kind.resource}
      queryKey={kind.queryKey}
      row={row}
      form={form}
      back={back}
      title={row?.name ?? t('connections.form.add')}
      subtitle={row ? undefined : t('connections.form.subtitle')}
      mark={row?.isStopped && <Chip tone="stone">{t('connections.stopped')}</Chip>}
      actions={
        row && (
          <ButtonLink
            to={`${kind.to}/calls?connectionId=${row.id}`}
            state={fromHere}
            variant="secondary"
            icon="history"
          >
            {t('connections.calls.see')}
          </ButtonLink>
        )
      }
      submit={t('connections.form.submit')}
      remove={
        row && {
          run: () => kind.api.end(row.id),
          label: t('connections.end.action'),
          title: t('connections.end.title', { name: row.name }),
          text: t('connections.end.text'),
          confirm: t('connections.end.confirm'),
          done: t('connections.end.done'),
        }
      }
      aside={
        row && (
          <AboutCard
            row={row}
            facts={[
              [t('connections.person'), row.person.name],
              [t('connections.kind'), t(`connections.kinds.${row.kind}`)],
              [t('connections.hint'), row.hint && <bdi dir="ltr">…{row.hint}</bdi>],
              [
                t('connections.used'),
                row.lastUsedAt ? ago(row.lastUsedAt) : t('connections.never'),
              ],
              [
                t('connections.ends'),
                row.expiresAt ? instantDate(row.expiresAt) : t('connections.endsNever'),
              ],
            ]}
          >
            {row.isStopped && (
              <p className="text-[13.5px] text-muted">{t('connections.stoppedText')}</p>
            )}
          </AboutCard>
        )
      }
    >
      <FormSection title={t('records.details')}>
        <TextField
          form={form}
          name="name"
          label={t('connections.form.name')}
          hint={t('connections.form.nameHint')}
          maxLength={80}
        />
        {!row && (
          <ChoiceField
            form={form}
            name="days"
            label={t('connections.form.days')}
            options={DAYS.map((d) => ({
              value: d,
              label: t(`connections.form.dayOptions.d${d}`),
            }))}
          />
        )}
      </FormSection>
      <Card
        as="section"
        aria-labelledby="program-access"
        className="flex flex-col gap-3.5 p-4 sm:p-5"
      >
        <h2 id="program-access" className="font-display text-[16.5px] font-semibold">
          {t('connections.access')}
        </h2>
        {row && !row.isMine && (
          <p className="text-[13.5px] text-muted">
            {t('connections.form.notMine', { name: row.person.name })}
          </p>
        )}
        {/* Whoever may only look sees what it holds, and turns nothing on or off. */}
        <AccessChoice
          groups={groups}
          value={form.values.permissions}
          onChange={(next) => form.set('permissions', next)}
          only={row && !row.isMine ? row.permissions : undefined}
        />
        {wrong && (
          <p role="alert" className="text-[13px] text-danger">
            {wrong}
          </p>
        )}
      </Card>
    </RecordPage>
  );
}

/** The key, this once: only its hash is kept. */
function KeyMade({ token, back }: { token: string; back: ListLink }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('connections.form.made')} />
      <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
        <CopyField value={token} label={t('connections.form.token')} />
        <p className="text-[13.5px] text-muted">{t('connections.form.madeText')}</p>
        <ButtonLink to={back.to} state={back.state} className="self-start">
          {t('common.done')}
        </ButtonLink>
      </Card>
    </>
  );
}
