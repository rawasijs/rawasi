import { useTranslation } from 'react-i18next';
import type { ApprovalRequest } from '@starter/api-types';
import { approvalTone, money } from '@starter/shared';
import { Chip } from '@/components/Chip';

/** How a request stands, in a chip. */
export function ApprovalStatusChip({ status }: { status: ApprovalRequest['status'] }) {
  const { t } = useTranslation();
  return <Chip tone={approvalTone[status]}>{t(`approvals.statuses.${status}`)}</Chip>;
}

/** Its amount, where it has one. */
export function Amount({ of }: { of: Pick<ApprovalRequest, 'amount'> }) {
  const { t } = useTranslation();
  return of.amount === null ? '—' : `${money(of.amount)} ${t('common.sar')}`;
}
