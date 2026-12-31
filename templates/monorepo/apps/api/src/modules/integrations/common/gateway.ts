import { Moyasar, PaymentError, PayTabs, Tap, type PaymentProvider } from '@rawasi/payments';
import { check, type Check } from './checks';

/** The gateways money may be taken through (@rawasi/payments). */
export const GATEWAY_NAMES = ['moyasar', 'tap', 'paytabs'] as const;
export type GatewayName = (typeof GATEWAY_NAMES)[number];

export interface GatewayKeys {
  secretKey?: string;
  /** Moyasar: the webhooks' secret token. */
  webhookSecret?: string;
  /** PayTabs. */
  profileId?: string;
}

/** A gateway with its keys. */
export function gatewayWith(name: GatewayName, keys: GatewayKeys): PaymentProvider {
  const secretKey = keys.secretKey ?? '';
  switch (name) {
    case 'moyasar':
      return new Moyasar({
        secretKey,
        ...(keys.webhookSecret ? { webhookSecret: keys.webhookSecret } : {}),
      });
    case 'tap':
      return new Tap({ secretKey });
    case 'paytabs':
      return new PayTabs({ profileId: keys.profileId ?? '', serverKey: secretKey });
  }
}

/** A payment no gateway has: what it answers tells whether it took the keys. */
const NO_PAYMENT = 'connection-test';
const TEST_KEY = /^sk_test_/;

/** Whether a gateway takes its keys: asked about a payment there is not, so nothing is made. */
export async function tryGateway(
  gateway: Pick<PaymentProvider, 'lookup'>,
  name: GatewayName,
  keys: GatewayKeys,
): Promise<Check> {
  try {
    await gateway.lookup(NO_PAYMENT);
  } catch (e) {
    if (!(e instanceof PaymentError)) throw e;
    if (e.code === 'PAYMENT_PROVIDER_UNREACHABLE') return check('fail', 'GATEWAY_UNREACHABLE');
    // PayTabs refuses a key in words, not in the status.
    if (e.code === 'PAYMENT_NOT_CONFIGURED' || /authenti|authoriz|credential/i.test(e.reason))
      return check('fail', 'GATEWAY_KEYS_REFUSED', { said: e.reason });
  }
  if (TEST_KEY.test(keys.secretKey ?? '')) return check('warn', 'GATEWAY_TEST_KEYS');
  if (name === 'moyasar' && !keys.webhookSecret) return check('warn', 'WEBHOOK_SECRET_MISSING');
  return check('ok', 'GATEWAY_OK');
}
