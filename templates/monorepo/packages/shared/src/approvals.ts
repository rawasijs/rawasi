import type {
  ApprovalRequest,
  ApprovalRequestDetail,
  CreateApprovalRequest,
} from '@starter/api-types';
import type { FormErrors } from './form';
import { parseSar } from './format';
import type { Tone } from './status';

/** How a request stands: waiting (amber), agreed to (brand), refused (danger), withdrawn (stone). */
export const approvalTone: Record<ApprovalRequest['status'], Tone> = {
  pending: 'amber',
  approved: 'brand',
  rejected: 'danger',
  cancelled: 'stone',
};

/** Where a step of its path is. */
export const approvalStepTone: Record<ApprovalRequestDetail['steps'][number]['state'], Tone> = {
  done: 'brand',
  current: 'amber',
  waiting: 'plain',
  rejected: 'danger',
  skipped: 'stone',
};

export interface ApprovalRequestValues {
  typeId: string;
  title: string;
  details: string;
  /** In riyals, as typed; read only for a kind that asks for one. */
  amount: string;
}

/** A new request before the API sees it. */
export function checkApprovalRequest(
  v: ApprovalRequestValues,
  asksAmount: boolean,
): { body: CreateApprovalRequest | null; errors: FormErrors<ApprovalRequestValues> } {
  const errors: FormErrors<ApprovalRequestValues> = {};
  const amount = asksAmount ? parseSar(v.amount) : null;
  if (!v.typeId) errors.typeId = 'common.required';
  if (!v.title.trim()) errors.title = 'common.required';
  if (asksAmount && !amount)
    errors.amount = v.amount.trim() ? 'common.invalidAmount' : 'common.required';
  if (Object.keys(errors).length > 0) return { body: null, errors };
  return {
    body: { typeId: v.typeId, title: v.title.trim(), details: v.details.trim() || null, amount },
    errors,
  };
}
