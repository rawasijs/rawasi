import { useTranslation } from 'react-i18next';
import type { PaymentLink, PaymentRefund } from '@starter/api-types';
import type { Tone } from '@starter/shared';
import { Chip } from '@/components/Chip';

const TONES: Record<PaymentLink['status'], Tone> = {
  pending: 'amber',
  paid: 'brand',
  refunded: 'stone',
  cancelled: 'stone',
};

/** How a link stands: waiting past its last day says so, and so does one partly given back. */
export function LinkStatusChip({
  of: l,
}: {
  of: Pick<PaymentLink, 'status' | 'expired' | 'refundedAmount'>;
}) {
  const { t } = useTranslation();
  if (l.expired) return <Chip tone="stone">{t('paymentLinks.expired')}</Chip>;
  if (l.status === 'paid' && l.refundedAmount > 0)
    return <Chip tone="brand">{t('paymentLinks.partly')}</Chip>;
  return <Chip tone={TONES[l.status]}>{t(`paymentLinks.statuses.${l.status}`)}</Chip>;
}

const REFUND_TONES: Record<PaymentRefund['status'], Tone> = {
  waiting: 'amber',
  unsent: 'danger',
  sending: 'amber',
  unknown: 'danger',
  done: 'brand',
  failed: 'danger',
  refused: 'stone',
};
export function RefundStatusChip({ status }: { status: PaymentRefund['status'] }) {
  const { t } = useTranslation();
  return <Chip tone={REFUND_TONES[status]}>{t(`paymentLinks.refund.statuses.${status}`)}</Chip>;
}
