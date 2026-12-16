import { chargesSavedCards, PaymentError } from '@rawasi/payments';
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../config/env';
import { gatewayFor, NO_GATEWAY } from './gateway';

const base = {
  DATABASE_URL: 'postgresql://app:app@localhost:5432/app',
  JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
};

describe('gatewayFor', () => {
  it('takes no payments by default, and believes no webhook', async () => {
    const gateway = gatewayFor(loadEnv(base));
    expect(gateway).toBe(NO_GATEWAY);
    await expect(
      gateway.createPayment({ amount: 100, orderReference: 'x', returnUrl: 'https://a.b' }),
    ).rejects.toMatchObject({ code: 'PAYMENT_NOT_CONFIGURED' });
    await expect(gateway.lookup('p')).rejects.toBeInstanceOf(PaymentError);
    await expect(
      gateway.refund({ reference: {}, amount: 1, refundReference: 'r' }),
    ).rejects.toBeInstanceOf(PaymentError);
    await expect(gateway.verifyWebhook('{}', {})).resolves.toBeNull();
  });

  it('builds the gateway PAYMENT_DRIVER names, the card-keeping ones among them', () => {
    const tap = gatewayFor(loadEnv({ ...base, PAYMENT_DRIVER: 'tap', PAYMENT_SECRET_KEY: 'sk' }));
    expect(tap.provider).toBe('tap');
    expect(chargesSavedCards(tap)).toBe(true);
    const paytabs = gatewayFor(
      loadEnv({
        ...base,
        PAYMENT_DRIVER: 'paytabs',
        PAYMENT_SECRET_KEY: 'sk',
        PAYMENT_PROFILE_ID: '123',
      }),
    );
    expect(paytabs.provider).toBe('paytabs');
    const moyasar = gatewayFor(
      loadEnv({ ...base, PAYMENT_DRIVER: 'moyasar', PAYMENT_SECRET_KEY: 'sk' }),
    );
    expect(moyasar.provider).toBe('moyasar');
  });

  it('refuses a gateway without its keys', () => {
    expect(() => loadEnv({ ...base, PAYMENT_DRIVER: 'tap' })).toThrow(/PAYMENT_SECRET_KEY/);
    expect(() => loadEnv({ ...base, PAYMENT_DRIVER: 'paytabs', PAYMENT_SECRET_KEY: 'sk' })).toThrow(
      /PAYMENT_PROFILE_ID/,
    );
  });
});
