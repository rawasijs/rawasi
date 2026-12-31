import {
  PaymentError,
  type PaymentEvent,
  type PaymentProvider,
  type PaymentSession,
  type RefundResult,
} from '@rawasi/payments';
import type { Env } from '../config/env';
import { gatewayWith } from '../modules/integrations/common/gateway';

const notSet = () =>
  new PaymentError(
    'PAYMENT_NOT_CONFIGURED',
    'none',
    'no payment gateway is set (in the admin, or PAYMENT_DRIVER)',
  );

/** PAYMENT_DRIVER=none: every payment is refused, and no webhook is believed. */
export const NO_GATEWAY: PaymentProvider = {
  provider: 'none',
  createPayment: (): Promise<PaymentSession> => Promise.reject(notSet()),
  lookup: (): Promise<PaymentEvent> => Promise.reject(notSet()),
  refund: (): Promise<RefundResult> => Promise.reject(notSet()),
  verifyWebhook: () => Promise.resolve(null),
};

/** The gateway some settings name, with its keys (@rawasi/payments). */
export function gatewayFor(env: Env): PaymentProvider {
  if (env.PAYMENT_DRIVER === 'none') return NO_GATEWAY;
  return gatewayWith(env.PAYMENT_DRIVER, gatewayKeys(env));
}

export const gatewayKeys = (env: Env) => ({
  secretKey: env.PAYMENT_SECRET_KEY,
  webhookSecret: env.PAYMENT_WEBHOOK_SECRET,
  profileId: env.PAYMENT_PROFILE_ID,
});
