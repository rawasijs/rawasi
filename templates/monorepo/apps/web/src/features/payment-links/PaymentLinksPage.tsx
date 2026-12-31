import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Icon } from '@/components/Icon';
import { Card } from '@/components/Layout';
import { RecordsPage } from '@/components/records/RecordsPage';
import { LinkStatusChip } from './state';
import { LINK_STATUSES, useSar } from './words';

/** What the team asked its customers for: what waits, what was paid. */
export function PaymentLinksPage() {
  const { t } = useTranslation();
  const sar = useSar();
  return (
    <RecordsPage
      resource="payment-links"
      queryKey={keys.paymentLinks}
      source={{ list: (query) => api.paymentLinks.list(query) }}
      to="/payment-links"
      title={t('paymentLinks.title')}
      subtitle={t('paymentLinks.subtitle')}
      add={t('paymentLinks.add')}
      empty={t('paymentLinks.empty')}
      icon="card"
      searchPlaceholder={t('paymentLinks.searchPlaceholder')}
      filters={[
        {
          kind: 'tabs',
          key: 'status',
          label: t('paymentLinks.statusLabel'),
          options: LINK_STATUSES.map((s) => ({
            value: s,
            label: t(`paymentLinks.statuses.${s}`),
          })),
        },
      ]}
      lead={{
        label: t('paymentLinks.payer'),
        title: (l) => l.payerName,
        mark: (l) => <LinkStatusChip of={l} />,
        note: (l) => l.description,
      }}
      columns={[
        {
          key: 'amount',
          label: t('paymentLinks.amount'),
          className: 'num whitespace-nowrap font-semibold',
          cell: (l) => sar(l.amount),
        },
        {
          key: 'reference',
          label: t('paymentLinks.reference'),
          className: 'num whitespace-nowrap text-muted',
          cell: (l) => <bdi>{l.reference}</bdi>,
        },
        {
          key: 'asked',
          label: t('paymentLinks.asked'),
          className: 'whitespace-nowrap text-muted',
          cell: (l) => ago(l.createdAt),
        },
      ]}
    >
      <Totals />
    </RecordsPage>
  );
}

/** What waits and what came this month; and that nobody can pay yet, while no gateway is set. */
function Totals() {
  const { t } = useTranslation();
  const { can } = useCan();
  const sar = useSar();
  const q = useQuery({
    queryKey: [...keys.paymentLinks, 'summary'],
    queryFn: () => api.paymentLinks.summary(),
  });
  if (!q.data) return null;
  return (
    <>
      {!q.data.online && (
        <p
          role="status"
          className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl bg-amber-soft px-4 py-3 text-amber"
        >
          <Icon name="alert" size={18} />
          {t('paymentLinks.offline')}
          {can('payment-link-settings:view') && (
            <Link to="/payment-links/settings" className="font-semibold text-amber underline">
              {t('paymentLinks.offlineLink')}
            </Link>
          )}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {(['pending', 'paid'] as const).map((of) => (
          <Card key={of} className="flex flex-col gap-0.5 px-4 py-3.5">
            <span className="text-[13px] text-muted">{t(`paymentLinks.summary.${of}`)}</span>
            <span className="num text-2xl font-semibold">{sar(q.data[of].amount)}</span>
          </Card>
        ))}
      </div>
    </>
  );
}
