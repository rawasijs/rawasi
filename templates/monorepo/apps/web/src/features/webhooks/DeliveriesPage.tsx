import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { formatDateTime } from '@rawasi/shared';
import type { WebhookDelivery } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { useWayBack } from '@/components/records/address';
import { RecordsPage } from '@/components/records/RecordsPage';
import { useToast } from '@/components/useToast';
import { errorMessage } from '@/lib/errors';
import { useProblem } from './useProblem';

const TONES = { waiting: 'amber', delivered: 'brand', failed: 'danger' } as const;
const STATUSES = ['waiting', 'delivered', 'failed'] as const;

/** What a system was told, the newest first, and how it answered. */
export function DeliveriesPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const why = useProblem();
  const webhook = useQuery({
    queryKey: [...keys.webhooks, id],
    queryFn: () => api.webhooks.get(id),
  });
  const kinds = useQuery({
    queryKey: [...keys.webhooks, 'kinds'],
    queryFn: () => api.webhooks.kinds(),
  });
  const back = useWayBack({ to: `/webhooks/${id}`, label: webhook.data?.name ?? '' });
  const queryKey = [...keys.webhooks, id, 'deliveries'];
  const again = useMutation({
    mutationFn: (delivery: string) => api.webhooks.again(id, delivery),
    onSuccess: () => {
      toast(t('webhooks.deliveries.sent'));
      return client.invalidateQueries({ queryKey });
    },
    onError: (e) => toast(errorMessage(e)),
  });
  const nameOf = (event: string) => {
    for (const k of kinds.data ?? []) {
      const found = k.events.find((e) => e.name === event);
      if (found) return `${k.label}: ${found.label}`;
    }
    return event;
  };
  return (
    <RecordsPage<WebhookDelivery>
      resource="webhooks"
      queryKey={queryKey}
      source={{ list: (q) => api.webhooks.deliveries(id, q) }}
      title={t('webhooks.deliveries.title')}
      subtitle={t('webhooks.deliveries.subtitle', { name: webhook.data?.name ?? '' })}
      back={back}
      empty={t('webhooks.deliveries.empty')}
      icon="history"
      filters={[
        {
          kind: 'tabs',
          key: 'status',
          label: t('webhooks.deliveries.status'),
          options: STATUSES.map((s) => ({
            value: s,
            label: t(`webhooks.deliveries.statuses.${s}`),
          })),
        },
      ]}
      lead={{
        label: t('webhooks.deliveries.event'),
        title: (d) => nameOf(d.event),
        note: (d) => (d.problem ? why(d.problem, d.statusCode) : null),
      }}
      columns={[
        {
          key: 'status',
          label: t('webhooks.deliveries.status'),
          cell: (d) => (
            <Chip tone={TONES[d.status]}>{t(`webhooks.deliveries.statuses.${d.status}`)}</Chip>
          ),
        },
        {
          key: 'attempts',
          label: t('webhooks.deliveries.attempts'),
          className: 'num text-muted',
          cell: (d) => d.attempts,
        },
        {
          key: 'when',
          label: t('webhooks.deliveries.when'),
          className: 'num text-muted',
          cell: (d) => formatDateTime(d.createdAt, LOCALE),
        },
        {
          key: 'again',
          label: '',
          phone: 'bare',
          cell: (d) =>
            d.status !== 'waiting' &&
            can('webhooks:update') && (
              <Button
                variant="ghost"
                busy={again.isPending && again.variables === d.id}
                onClick={() => again.mutate(d.id)}
              >
                {t('webhooks.deliveries.again')}
              </Button>
            ),
        },
      ]}
    />
  );
}
