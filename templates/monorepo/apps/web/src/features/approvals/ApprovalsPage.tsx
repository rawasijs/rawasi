import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { RecordsPage } from '@/components/records/RecordsPage';
import { Amount, ApprovalStatusChip } from './state';

const STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;

/** What waits for this person to agree, what they asked for, and everyone's for who may see it. */
export function ApprovalsPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const scopes = ['waiting', 'mine', ...(can('approvals:view-all') ? ['all' as const] : [])] as (
    'waiting' | 'mine' | 'all'
  )[];
  return (
    <RecordsPage
      resource="approvals"
      queryKey={keys.approvals}
      source={{ list: (query) => api.approvals.list(query) }}
      to="/approvals"
      title={t('approvals.title')}
      subtitle={t('approvals.subtitle')}
      add={t('approvals.add')}
      empty={t('approvals.empty')}
      icon="check"
      searchPlaceholder={t('approvals.searchPlaceholder')}
      actions={
        <ButtonLink to="/approvals/delegation" variant="secondary" icon="swap">
          {t('approvals.away.link')}
        </ButtonLink>
      }
      filters={[
        {
          kind: 'tabs',
          key: 'scope',
          label: t('approvals.scope'),
          usual: 'waiting',
          options: scopes.map((s) => ({ value: s, label: t(`approvals.scopes.${s}`) })),
        },
        {
          kind: 'select',
          key: 'status',
          label: t('approvals.statusLabel'),
          all: t('approvals.allStatuses'),
          options: STATUSES.map((s) => ({ value: s, label: t(`approvals.statuses.${s}`) })),
        },
      ]}
      lead={{
        label: t('approvals.request'),
        title: (r) => r.title,
        mark: (r) => <ApprovalStatusChip status={r.status} />,
        note: (r) => r.typeName,
      }}
      columns={[
        {
          key: 'requester',
          label: t('approvals.requester'),
          cell: (r) => r.requester?.name ?? t('approvals.gone'),
        },
        {
          key: 'amount',
          label: t('approvals.amount'),
          className: 'num whitespace-nowrap',
          cell: (r) => <Amount of={r} />,
        },
        {
          key: 'at',
          label: t('approvals.at'),
          className: 'text-muted',
          cell: (r) =>
            r.stepName === null
              ? '—'
              : t('approvals.stepOf', { name: r.stepName, step: r.step, count: r.stepsCount }),
        },
        {
          key: 'asked',
          label: t('approvals.asked'),
          className: 'whitespace-nowrap text-muted',
          cell: (r) => ago(r.createdAt),
        },
      ]}
    />
  );
}
