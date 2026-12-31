import { isSaudiMobile } from '@rawasi/shared';
import type { CreatePaymentLink, PaymentLink, PaymentRefund } from '@starter/api-types';
import type { FormErrorKey } from './form';
import { parseSar, today } from './format';
import type { Tone } from './status';

/** A link's states as people see them: two more than it is kept with. */
export type PaymentLinkState = PaymentLink['status'] | 'expired' | 'partly';

/** Waiting past its last day is `expired`; paid, and some of it given back, is `partly`. */
export const paymentLinkState = (
  l: Pick<PaymentLink, 'status' | 'expired' | 'refundedAmount'>,
): PaymentLinkState =>
  l.expired ? 'expired' : l.status === 'paid' && l.refundedAmount > 0 ? 'partly' : l.status;

export const paymentLinkTone: Record<PaymentLinkState, Tone> = {
  pending: 'amber',
  paid: 'brand',
  partly: 'brand',
  refunded: 'stone',
  cancelled: 'stone',
  expired: 'stone',
};

/** Where money given back is: what a person has to look at is red. */
export const refundTone: Record<PaymentRefund['status'], Tone> = {
  waiting: 'amber',
  unsent: 'danger',
  sending: 'amber',
  unknown: 'danger',
  done: 'brand',
  failed: 'danger',
  refused: 'stone',
};

export interface PaymentLinkValues {
  payerName: string;
  payerPhone: string;
  payerEmail: string;
  description: string;
  /** In riyals, as typed. */
  amount: string;
  payBy: string;
}
export type PaymentLinkErrors = Partial<
  Record<
    keyof PaymentLinkValues,
    FormErrorKey | 'users.form.invalidMobile' | 'auth.invalidEmail' | 'paymentLinks.form.pastDay'
  >
>;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A new link before the API sees it. */
export function checkPaymentLink(
  v: PaymentLinkValues,
  now = today(),
): { body: CreatePaymentLink | null; errors: PaymentLinkErrors } {
  const errors: PaymentLinkErrors = {};
  const amount = parseSar(v.amount);
  const [phone, email] = [v.payerPhone.trim(), v.payerEmail.trim()];
  if (!v.payerName.trim()) errors.payerName = 'common.required';
  if (!v.description.trim()) errors.description = 'common.required';
  if (!amount) errors.amount = v.amount.trim() ? 'common.invalidAmount' : 'common.required';
  if (phone && !isSaudiMobile(phone)) errors.payerPhone = 'users.form.invalidMobile';
  if (email && !EMAIL.test(email)) errors.payerEmail = 'auth.invalidEmail';
  if (v.payBy && v.payBy < now) errors.payBy = 'paymentLinks.form.pastDay';
  if (!amount || Object.keys(errors).length > 0) return { body: null, errors };
  return {
    body: {
      payerName: v.payerName.trim(),
      payerPhone: phone || null,
      payerEmail: email || null,
      description: v.description.trim(),
      amount,
      payBy: v.payBy || null,
    },
    errors,
  };
}
