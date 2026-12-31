import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import type { AskForRecord } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Card, CardHeader } from '@/components/Layout';
import { FormError } from '@/components/States';
import { LinkStatusChip } from './state';
import { useSar } from './words';
import { useLinkAction } from './useLink';

/**
 * A record's payment on its own page: its link and how it stands, or making one. What it comes to is
 * the API's to say (`PaymentKind.read`), never sent from here.
 */
export function PaymentCard({ record }: { record: AskForRecord }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const sar = useSar();
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: [...keys.paymentLinks, 'record', record.subjectType, record.subjectId],
    queryFn: () => api.paymentLinks.list({ ...record, limit: 1 }),
    enabled: can('payment-links:view'),
  });
  const make = useLinkAction(
    () => api.paymentLinks.forRecord(record),
    (link) => void navigate(`/payment-links/${link.id}`),
  );
  if (!q.data) return null;
  const [last] = q.data.data;
  const over = !last || last.status === 'cancelled' || last.status === 'refunded';
  return (
    <Card aria-labelledby="record-payment">
      <CardHeader
        id="record-payment"
        title={t('paymentLinks.card.title')}
        aside={last && <LinkStatusChip of={last} />}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4">
        {last ? (
          <p className="flex flex-wrap gap-x-3">
            <span className="num font-semibold">{sar(last.amount)}</span>
            <Link to={`/payment-links/${last.id}`} className="font-semibold text-brand">
              {t('paymentLinks.card.open')}
            </Link>
          </p>
        ) : (
          <p className="text-muted">{t('paymentLinks.card.none')}</p>
        )}
        {over && can('payment-links:create') && (
          <Button icon="card" busy={make.isPending} onClick={() => make.mutate()}>
            {t('paymentLinks.card.make')}
          </Button>
        )}
        <FormError error={make.error} />
      </div>
    </Card>
  );
}
