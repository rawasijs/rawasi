import {
  Moyasar,
  PaymentError,
  PayTabs,
  Tap,
  type PaymentProvider,
  type PaymentReference,
} from '@rawasi/payments';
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
const KEYS_REFUSED = /^800\.900\./;

/** What its keys say of themselves, before it is asked. */
export interface GatewayHints {
  /** Keys for trying: no real money is paid with them. */
  testKeys: boolean;
  /** Its webhooks are not believed without a secret that is not there. */
  unheard: boolean;
}
export const hintsOf = (name: GatewayName, keys: GatewayKeys): GatewayHints => ({
  testKeys: isTestKey(keys.secretKey),
  unheard: name === 'moyasar' && !keys.webhookSecret,
});
export const isTestKey = (key = ''): boolean => TEST_KEY.test(key);

/** Whether a gateway takes its keys: asked about a payment there is not, so nothing is made. */
export async function tryGateway(
  gateway: Pick<PaymentProvider, 'lookup'>,
  hints: GatewayHints,
  reference?: PaymentReference,
): Promise<Check> {
  try {
    const { eventType } = await gateway.lookup(NO_PAYMENT, reference);
    // HyperPay refuses its keys with a result code of its own.
    if (KEYS_REFUSED.test(eventType))
      return check('fail', 'GATEWAY_KEYS_REFUSED', { said: eventType });
  } catch (e) {
    if (!(e instanceof PaymentError)) throw e;
    if (e.code === 'PAYMENT_PROVIDER_UNREACHABLE') return check('fail', 'GATEWAY_UNREACHABLE');
    // PayTabs refuses a key in words, not in the status.
    if (e.code === 'PAYMENT_NOT_CONFIGURED' || /authenti|authoriz|credential/i.test(e.reason))
      return check('fail', 'GATEWAY_KEYS_REFUSED', { said: e.reason });
  }
  if (hints.testKeys) return check('warn', 'GATEWAY_TEST_KEYS');
  if (hints.unheard) return check('warn', 'WEBHOOK_SECRET_MISSING');
  return check('ok', 'GATEWAY_OK');
}
