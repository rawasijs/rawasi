import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@rawasi/shared';
import type { ConnectionCall } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { Chip } from '@/components/Chip';
import { useWayBack } from '@/components/records/address';
import { RecordsPage } from '@/components/records/RecordsPage';
import { useKind } from './kinds';

/** What the connected programs asked for, the newest first: where, and whether it went through. */
export function CallsPage() {
  const { t } = useTranslation();
  const kind = useKind();
  const back = useWayBack({ to: kind.to, label: t(kind.title) });
  return (
    <RecordsPage<ConnectionCall>
      resource={kind.resource}
      queryKey={[...kind.queryKey, 'calls']}
      source={{ list: kind.api.calls }}
      title={t('connections.calls.title')}
      subtitle={t('connections.calls.subtitle')}
      back={back}
      empty={t('connections.calls.empty')}
      icon="history"
      filters={[
        {
          kind: 'tabs',
          key: 'changes',
          label: t('connections.calls.kind'),
          options: [
            { value: 'true', label: t('connections.calls.changes') },
            { value: 'false', label: t('connections.calls.reads') },
          ],
        },
        {
          kind: 'lookup',
          key: 'connectionId',
          label: t('connections.program'),
          all: t('connections.calls.all'),
          resource: kind.resource,
          read: kind.api.lookup,
        },
      ]}
      lead={{
        label: t('connections.calls.asked'),
        title: (c) =>
          t(`connections.calls.${c.changes ? 'changed' : 'read'}`, {
            name: c.resource?.label[LOCALE] ?? t('connections.calls.other'),
          }),
        icon: (c) => (c.changes ? 'edit' : 'eye'),
        note: (c) => (
          <bdi dir="ltr" className="font-mono break-all">
            {c.method} {c.path.replace('/api/v1', '')}
          </bdi>
        ),
      }}
      columns={[
        {
          key: 'program',
          label: t('connections.program'),
          cell: (c) => <bdi>{c.connection.name}</bdi>,
        },
        {
          key: 'outcome',
          label: t('connections.calls.outcome'),
          cell: (c) => (
            <Chip tone={c.ok ? 'brand' : 'danger'}>
              {c.ok
                ? t('connections.calls.ok')
                : t('connections.calls.failed', { status: c.status })}
            </Chip>
          ),
        },
        {
          key: 'when',
          label: t('connections.calls.when'),
          className: 'num text-muted',
          cell: (c) => formatDateTime(c.at, LOCALE),
        },
      ]}
    />
  );
}
