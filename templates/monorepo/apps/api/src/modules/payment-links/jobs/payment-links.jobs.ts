import { defineJob } from '@rawasi/nest-jobs';

export interface PaymentLinkData {
  linkId: string;
}
/** Paid: what waited for it goes on, its payer gets a receipt, and whoever asked is told. */
export const PAYMENT_LINK_PAID = defineJob<PaymentLinkData>('payment-link-paid', { attempts: 5 });

export interface SendPaymentLinkData extends PaymentLinkData {
  channels: ('email' | 'sms')[];
}
/** The link sent to its payer, as a person asked. */
export const SEND_PAYMENT_LINK = defineJob<SendPaymentLinkData>('send-payment-link', {
  attempts: 3,
});

export interface PaymentAttemptData {
  attemptId: string;
}
/** The gateway asked about a page opened a while ago: its payer may have paid and never come back. */
export const CHECK_PAYMENT = defineJob<PaymentAttemptData>('check-payment', { attempts: 3 });
/** When it is asked, after the page is opened. */
export const CHECK_AFTER_MS = [10 * 60_000, 2 * 60 * 60_000] as const;

/** Paid twice: whoever asked is told, to give the second back. */
export const PAYMENT_PAID_TWICE = defineJob<PaymentAttemptData>('payment-paid-twice', {
  attempts: 3,
});

export interface PaymentRefundData {
  refundId: string;
}
/** Money given back: the record's own part, then its payer is told. */
export const PAYMENT_REFUNDED = defineJob<PaymentRefundData>('payment-refunded', { attempts: 5 });
