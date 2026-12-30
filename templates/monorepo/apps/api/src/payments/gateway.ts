import {
  Moyasar,
  PaymentError,
  PayTabs,
  Tap,
  type PaymentEvent,
  type PaymentProvider,
  type PaymentSession,
  type RefundResult,
} from '@rawasi/payments';
import type { Env } from '../config/env';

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
  const key = env.PAYMENT_SECRET_KEY ?? '';
  switch (env.PAYMENT_DRIVER) {
    case 'moyasar':
      return new Moyasar({
        secretKey: key,
        ...(env.PAYMENT_WEBHOOK_SECRET ? { webhookSecret: env.PAYMENT_WEBHOOK_SECRET } : {}),
      });
    case 'tap':
      return new Tap({ secretKey: key });
    case 'paytabs':
      return new PayTabs({ profileId: env.PAYMENT_PROFILE_ID ?? '', serverKey: key });
    case 'none':
      return NO_GATEWAY;
  }
}
