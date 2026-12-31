import { useTranslation } from 'react-i18next';
import type { PaymentLink, PaymentRefund } from '@starter/api-types';
import { paymentLinkState, paymentLinkTone, refundTone } from '@starter/shared';
import { Chip } from '@/components/Chip';

/** How a link stands: waiting past its last day says so, and so does one partly given back. */
export function LinkStatusChip({
  of: link,
}: {
  of: Pick<PaymentLink, 'status' | 'expired' | 'refundedAmount'>;
}) {
  const { t } = useTranslation();
  const state = paymentLinkState(link);
  return <Chip tone={paymentLinkTone[state]}>{t(`paymentLinks.statuses.${state}`)}</Chip>;
}

export function RefundStatusChip({ status }: { status: PaymentRefund['status'] }) {
  const { t } = useTranslation();
  return <Chip tone={refundTone[status]}>{t(`paymentLinks.refund.statuses.${status}`)}</Chip>;
}
