import { useTranslation } from 'react-i18next';
import type { ApprovalRequest } from '@starter/api-types';
import type { Tone } from '@starter/shared';
import { money } from '@starter/shared';
import { Chip } from '@/components/Chip';

const TONES: Record<ApprovalRequest['status'], Tone> = {
  pending: 'amber',
  approved: 'brand',
  rejected: 'danger',
  cancelled: 'stone',
};

/** How a request stands, in a chip. */
export function ApprovalStatusChip({ status }: { status: ApprovalRequest['status'] }) {
  const { t } = useTranslation();
  return <Chip tone={TONES[status]}>{t(`approvals.statuses.${status}`)}</Chip>;
}

/** Its amount, where it has one. */
export function Amount({ of }: { of: Pick<ApprovalRequest, 'amount'> }) {
  const { t } = useTranslation();
  return of.amount === null ? '—' : `${money(of.amount)} ${t('common.sar')}`;
}
