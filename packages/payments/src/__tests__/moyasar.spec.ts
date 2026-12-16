import { describe, expect, it } from 'vitest';
import { MOYASAR_PAYMENT_KEY, Moyasar, moyasarOutcome } from '../moyasar';
import type { CreatePaymentInput } from '../types';
import { fakeFetch, unreachable } from './fake-fetch';

/** Moyasar's hosted checkout against a stand-in: what is asked, and what each answer means. */

const input: CreatePaymentInput = {
  amount: 22_450,
  orderReference: 'INV-1001',
  description: 'Order 1001',
  returnUrl: 'https://shop.example/orders/1001/paid',
  cancelUrl: 'https://shop.example/cart',
};

const CHECKOUT = {
  id: 'chk-1',
  url: 'https://checkout.moyasar.com/c/chk-1',
  status: 'open',
};

const PAID = {
  id: 'pay-1',
  status: 'paid',
  amount: 22_450,
  currency: 'SAR',
  metadata: { [MOYASAR_PAYMENT_KEY]: 'our-id' },
};

const moyasar = (f: ReturnType<typeof fakeFetch>, webhookSecret?: string) =>
  new Moyasar({ secretKey: 'sk_test_1', webhookSecret, fetch: f.fetch });

describe('a Moyasar checkout', () => {
  it('is made with the secret key, in halalas, and carries an id of its own to every attempt', async () => {
    const f = fakeFetch({ body: CHECKOUT });
    const session = await moyasar(f).createPayment({ ...input, method: 'applepay' });
    const call = f.calls[0];
    expect(call?.url).toBe('https://api.moyasar.com/v1/checkouts');
    expect(call?.method).toBe('POST');
    expect(call?.headers.authorization).toBe(
      `Basic ${Buffer.from('sk_test_1:').toString('base64')}`,
    );
    const body = f.json();
    expect(body).toMatchObject({
      amount: 22_450,
      currency: 'SAR',
      description: 'Order 1001',
      success_url: input.returnUrl,
      back_url: input.cancelUrl,
      payment_methods: ['applepay'],
      metadata: { order_reference: 'INV-1001', [MOYASAR_PAYMENT_KEY]: session.id },
    });
    // No failure page: a declined payer stays on Moyasar's page and tries again.
    expect(body).not.toHaveProperty('failure_url');
    expect(session.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(session).toMatchObject({
      reference: { checkoutId: 'chk-1' },
      redirectUrl: 'https://checkout.moyasar.com/c/chk-1',
    });
  });

  it('asks for nothing without a page to come back to, or without a key', async () => {
    const f = fakeFetch();
    await expect(
      moyasar(f).createPayment({ ...input, returnUrl: undefined }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
      message: 'moyasar: needs returnUrl',
    });
    await expect(
      new Moyasar({ secretKey: '', fetch: f.fetch }).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
    });
    expect(f.calls).toHaveLength(0);
  });

  it('says so when the account has no hosted checkouts, and passes on any other refusal', async () => {
    await expect(
      moyasar(
        fakeFetch({ status: 400, body: { type: 'hosted_checkout_not_allowed' } }),
      ).createPayment(input),
    ).rejects.toMatchObject({ code: 'PAYMENT_NOT_CONFIGURED' });
    await expect(
      moyasar(
        fakeFetch({
          status: 400,
          body: { type: 'validation_error', message: 'Amount is invalid' },
        }),
      ).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      message: 'moyasar: refused the checkout (HTTP 400, validation_error Amount is invalid)',
    });
    await expect(
      moyasar(fakeFetch({ status: 401, body: {} })).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
      message: 'moyasar: refused the secret key (HTTP 401)',
    });
  });
});

describe('asking Moyasar', () => {
  it('reads a completed checkout through the payment that completed it', async () => {
    const f = fakeFetch(
      { body: { ...CHECKOUT, status: 'completed', payment_id: 'pay-1' } },
      { body: PAID },
    );
    const event = await moyasar(f).lookup('our-id', { checkoutId: 'chk-1' });
    expect(f.calls.map((c) => c.url)).toEqual([
      'https://api.moyasar.com/v1/checkouts/chk-1',
      'https://api.moyasar.com/v1/payments/pay-1',
    ]);
    expect(event).toMatchObject({
      eventId: 'pay-1:paid',
      paymentId: 'our-id',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { checkoutId: 'chk-1', paymentId: 'pay-1' },
    });
  });

  it('reads an open checkout as not known yet, and an expired or cancelled one as failed', async () => {
    expect(
      (await moyasar(fakeFetch({ body: CHECKOUT })).lookup('our-id', { checkoutId: 'chk-1' }))
        .outcome,
    ).toBe('pending');
    for (const status of ['expired', 'canceled']) {
      const event = await moyasar(fakeFetch({ body: { ...CHECKOUT, status } })).lookup('our-id', {
        checkoutId: 'chk-1',
      });
      expect(event).toMatchObject({ outcome: 'failed', eventId: `chk-1:${status}` });
    }
  });

  it('needs the checkout id from the session', async () => {
    await expect(moyasar(fakeFetch()).lookup('our-id')).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
    });
  });

  it('counts a paid payment refunded later as paid: refunds are yours', () => {
    expect(['paid', 'captured', 'refunded'].map(moyasarOutcome)).toEqual([
      'succeeded',
      'succeeded',
      'succeeded',
    ]);
    expect(['failed', 'voided'].map(moyasarOutcome)).toEqual(['failed', 'failed']);
    expect(['initiated', 'authorized'].map(moyasarOutcome)).toEqual(['pending', 'pending']);
  });
});

describe('a Moyasar refund', () => {
  const refund = { reference: { paymentId: 'pay-1' }, amount: 5_000, refundReference: 'RF-1' };

  it('refunds the payment by its id, for the amount given', async () => {
    const f = fakeFetch({ body: { ...PAID, status: 'refunded', refunded: 5_000 } });
    await expect(moyasar(f).refund(refund)).resolves.toEqual({ id: 'pay-1', status: 'succeeded' });
    expect(f.calls[0]?.url).toBe('https://api.moyasar.com/v1/payments/pay-1/refund');
    expect(f.json()).toEqual({ amount: 5_000 });
  });

  it('refuses without a payment id, and never calls one with no answer safe to send again', async () => {
    await expect(moyasar(fakeFetch()).refund({ ...refund, reference: {} })).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
    await expect(
      moyasar(fakeFetch({ status: 400, body: { type: 'invalid_request_error' } })).refund(refund),
    ).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
    await expect(moyasar(fakeFetch(unreachable())).refund(refund)).rejects.toMatchObject({
      code: 'REFUND_OUTCOME_UNKNOWN',
      retriable: false,
    });
    await expect(moyasar(fakeFetch({ body: { ...PAID } })).refund(refund)).rejects.toMatchObject({
      code: 'REFUND_OUTCOME_UNKNOWN',
    });
  });
});

describe('a Moyasar webhook', () => {
  const hook = (type: string, data: unknown = PAID, token = 'whsec-1') =>
    JSON.stringify({ id: 'evt-1', type, secret_token: token, data });

  it('is believed only with your secret token, and then Moyasar is asked', async () => {
    const f = fakeFetch({ body: PAID });
    const event = await moyasar(f, 'whsec-1').verifyWebhook(hook('payment_paid'), {});
    expect(f.calls[0]?.url).toBe('https://api.moyasar.com/v1/payments/pay-1');
    expect(event).toMatchObject({
      paymentId: 'our-id',
      outcome: 'succeeded',
      reference: { paymentId: 'pay-1' },
    });
    await expect(
      moyasar(fakeFetch(), 'whsec-1').verifyWebhook(hook('payment_paid', PAID, 'other'), {}),
    ).resolves.toBeNull();
    await expect(moyasar(fakeFetch()).verifyWebhook(hook('payment_paid'), {})).resolves.toBeNull();
    await expect(moyasar(fakeFetch(), 'whsec-1').verifyWebhook('not json', {})).resolves.toBeNull();
  });

  it('acknowledges refunds, voids and payments made elsewhere without asking', async () => {
    const f = fakeFetch();
    const driver = moyasar(f, 'whsec-1');
    await expect(driver.verifyWebhook(hook('payment_refunded'), {})).resolves.toMatchObject({
      outcome: 'ignored',
    });
    await expect(driver.verifyWebhook(hook('payment_voided'), {})).resolves.toMatchObject({
      outcome: 'ignored',
    });
    await expect(
      driver.verifyWebhook(hook('payment_paid', { ...PAID, metadata: {} }), {}),
    ).resolves.toMatchObject({ outcome: 'ignored', eventId: 'payment_paid:evt-1' });
    expect(f.calls).toHaveLength(0);
  });

  it('sends a new webhook’s one-time code back, or Moyasar would send it nothing', async () => {
    const verification = { webhook_id: 'wh-1', verification_code: '482913' };
    const f = fakeFetch({ body: { id: 'wh-1', verified: true } });
    const event = await moyasar(f, 'whsec-1').verifyWebhook(
      hook('webhook_verification', verification),
      {},
    );
    expect(f.calls[0]?.url).toBe('https://api.moyasar.com/v1/webhooks/wh-1/verify');
    expect(f.json()).toEqual({ code: '482913' });
    expect(event).toMatchObject({ outcome: 'ignored', eventType: 'webhook_verification' });
    // The code is spent: it is not kept in the log.
    expect(JSON.stringify(event)).not.toContain('482913');
  });

  it('sends no code back for a verification without your token, and fails loudly when Moyasar refuses it', async () => {
    const verification = { webhook_id: 'wh-1', verification_code: '482913' };
    const f = fakeFetch();
    await expect(
      moyasar(f, 'whsec-1').verifyWebhook(hook('webhook_verification', verification, 'other'), {}),
    ).resolves.toBeNull();
    expect(f.calls).toHaveLength(0);
    await expect(
      moyasar(
        fakeFetch({ status: 400, body: { type: 'webhook_verification_expired' } }),
        'whsec-1',
      ).verifyWebhook(hook('webhook_verification', verification), {}),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      message:
        'moyasar: refused the webhook’s verification code: ask Moyasar to resend it (HTTP 400, webhook_verification_expired)',
    });
  });
});
