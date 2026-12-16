import { describe, expect, it } from 'vitest';
import { Tabby, tabbyOutcome } from '../tabby';
import type { CreatePaymentInput } from '../types';
import { fakeFetch, unreachable } from './fake-fetch';

/** Tabby against a stand-in: what is asked, and what each answer means. */

const input: CreatePaymentInput = {
  amount: 22_450,
  orderReference: 'INV-1001',
  returnUrl: 'https://shop.example/orders/1001/paid',
  cancelUrl: 'https://shop.example/cart',
  vatAmount: 2_928,
  shippingAmount: 1_500,
  customer: {
    givenName: 'Noura',
    surname: 'Alqahtani',
    email: 'noura@example.com',
    phone: '0551234567',
  },
  shipping: {
    street1: 'King Fahd Road',
    street2: 'Unit 4',
    city: 'Riyadh',
    postcode: '12211',
    country: 'SA',
  },
  items: [
    {
      reference: 'SKU-1',
      name: 'Kettle',
      quantity: 2,
      unitAmount: 10_475,
      category: 'Home',
      url: 'https://shop.example/p/1',
    },
  ],
  history: { registeredAt: '2025-03-01T09:00:00Z', paidOrders: 4 },
};

const SESSION = {
  id: 'ses-1',
  status: 'created',
  payment: { id: 'pay-1', status: 'CREATED' },
  configuration: {
    available_products: {
      installments: [{ web_url: 'https://checkout.tabby.sa/?sessionId=ses-1' }],
    },
  },
};

const payment = (status: string, extra: Record<string, unknown> = {}) => ({
  id: 'pay-1',
  status,
  amount: '224.50',
  currency: 'SAR',
  ...extra,
});

const tabby = (
  f: ReturnType<typeof fakeFetch>,
  extra: Partial<ConstructorParameters<typeof Tabby>[0]> = {},
) => new Tabby({ secretKey: 'sk_test_1', merchantCode: 'shop-sa', fetch: f.fetch, ...extra });

describe('a Tabby session', () => {
  it('goes to the Saudi host with the secret key, and carries the order Tabby weighs', async () => {
    const f = fakeFetch({ body: SESSION });
    const session = await tabby(f).createPayment(input);
    expect(f.calls[0]?.url).toBe('https://api.tabby.sa/api/v2/checkout');
    expect(f.calls[0]?.headers.authorization).toBe('Bearer sk_test_1');
    expect(f.json()).toEqual({
      payment: {
        amount: '224.50',
        currency: 'SAR',
        description: 'INV-1001',
        buyer: { name: 'Noura Alqahtani', email: 'noura@example.com', phone: '+966551234567' },
        shipping_address: { city: 'Riyadh', address: 'King Fahd Road, Unit 4', zip: '12211' },
        order: {
          reference_id: 'INV-1001',
          tax_amount: '29.28',
          shipping_amount: '15.00',
          discount_amount: '0.00',
          items: [
            {
              reference_id: 'SKU-1',
              title: 'Kettle',
              quantity: 2,
              unit_price: '104.75',
              category: 'Home',
              product_url: 'https://shop.example/p/1',
            },
          ],
        },
        buyer_history: { registered_since: '2025-03-01T09:00:00Z', loyalty_level: 4 },
        meta: { order_id: 'INV-1001' },
      },
      lang: 'ar',
      merchant_code: 'shop-sa',
      merchant_urls: {
        success: input.returnUrl,
        cancel: input.cancelUrl,
        failure: input.returnUrl,
      },
    });
    expect(session).toEqual({
      id: 'pay-1',
      reference: { paymentId: 'pay-1' },
      redirectUrl: 'https://checkout.tabby.sa/?sessionId=ses-1',
    });
    const uae = fakeFetch({ body: SESSION });
    await tabby(uae, { region: 'ae' }).createPayment({ ...input, currency: 'AED' });
    expect(uae.calls[0]?.url).toBe('https://api.tabby.ai/api/v2/checkout');
  });

  it('names everything Tabby needs that the payment does not have, before asking', async () => {
    const f = fakeFetch();
    await expect(
      tabby(f).createPayment({
        amount: 100,
        orderReference: 'X',
        items: [{ reference: 'a', name: 'A', quantity: 1, unitAmount: 100 }],
      }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
      message:
        'tabby: needs returnUrl, the payer’s name, the payer’s email, the payer’s phone, the shipping city, street and postcode, a category for every line, the payer’s history with you',
    });
    expect(f.calls).toHaveLength(0);
  });

  it('declines when Tabby will not split for this payer, with its reason', async () => {
    const rejected = {
      status: 'rejected',
      payment: { id: 'pay-1' },
      configuration: {
        available_products: {},
        products: { installments: { rejection_reason: 'not_available' } },
      },
    };
    await expect(tabby(fakeFetch({ body: rejected })).createPayment(input)).rejects.toMatchObject({
      code: 'PAYMENT_DECLINED',
      message: 'tabby: will not split this payment (not_available): offer another way to pay',
    });
    await expect(
      tabby(
        fakeFetch({
          status: 400,
          body: { status: 'error', errorType: 'bad_data', error: 'could not decode request' },
        }),
      ).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      message: 'tabby: refused the session (HTTP 400, bad_data could not decode request)',
    });
  });
});

describe('asking Tabby', () => {
  it('captures an authorized payment in full, so it closes and reads as paid', async () => {
    const f = fakeFetch(
      { body: payment('AUTHORIZED') },
      { body: payment('CLOSED', { captures: [{ id: 'cap-1' }] }) },
    );
    const event = await tabby(f).lookup('pay-1');
    expect(f.calls[1]?.url).toBe('https://api.tabby.sa/api/v2/payments/pay-1/captures');
    expect(f.json(1)).toEqual({ amount: '224.50', reference_id: 'pay-1-capture' });
    expect(event).toMatchObject({
      eventId: 'pay-1:CLOSED',
      paymentId: 'pay-1',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { paymentId: 'pay-1' },
    });
  });

  it('asks again when the capture is refused, as when another call captured it first', async () => {
    const f = fakeFetch(
      { body: payment('AUTHORIZED') },
      { status: 400, body: { status: 'error', errorType: 'bad_data', error: 'could not capture' } },
      { body: payment('CLOSED') },
    );
    expect((await tabby(f).lookup('pay-1')).outcome).toBe('succeeded');
    expect(f.calls).toHaveLength(3);
  });

  it('reads created as not known yet, and rejected or expired as failed', async () => {
    expect((await tabby(fakeFetch({ body: payment('CREATED') })).lookup('pay-1')).outcome).toBe(
      'pending',
    );
    expect(tabbyOutcome('REJECTED')).toBe('failed');
    expect(tabbyOutcome('expired')).toBe('failed');
    expect(tabbyOutcome('closed')).toBe('succeeded');
  });

  it('fails when Tabby does not say what became of it', async () => {
    await expect(
      tabby(fakeFetch({ status: 404, body: { status: 'error', errorType: 'not_found' } })).lookup(
        'pay-1',
      ),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });
});

describe('a Tabby refund', () => {
  const refund = { reference: { paymentId: 'pay-1' }, amount: 5_000, refundReference: 'RF-1' };

  it('refunds under your id, which Tabby treats as the same refund when sent again', async () => {
    const f = fakeFetch({
      body: payment('CLOSED', { refunds: [{ id: 'ref-9', reference_id: 'RF-1' }] }),
    });
    await expect(tabby(f).refund(refund)).resolves.toEqual({ id: 'ref-9', status: 'succeeded' });
    expect(f.calls[0]?.url).toBe('https://api.tabby.sa/api/v2/payments/pay-1/refunds');
    expect(f.json()).toEqual({ amount: '50.00', reference_id: 'RF-1' });
    await expect(tabby(fakeFetch(unreachable())).refund(refund)).rejects.toMatchObject({
      retriable: true,
    });
    await expect(
      tabby(fakeFetch({ status: 400, body: { error: 'payment is disputed' } })).refund(refund),
    ).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
    await expect(tabby(fakeFetch()).refund({ ...refund, reference: {} })).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
  });
});

describe('a Tabby webhook', () => {
  const notice = JSON.stringify({ id: 'pay-1', status: 'closed', amount: '224.50' });

  it('is a notice: with your header’s secret, Tabby is asked for the payment', async () => {
    const f = fakeFetch({ body: payment('CLOSED') });
    const driver = tabby(f, { webhookSecret: 'hook-secret' });
    await expect(
      driver.verifyWebhook(notice, { 'X-Auth-Key': 'hook-secret' }),
    ).resolves.toMatchObject({
      paymentId: 'pay-1',
      outcome: 'succeeded',
    });
    expect(f.calls[0]?.url).toBe('https://api.tabby.sa/api/v2/payments/pay-1');
    const custom = tabby(fakeFetch({ body: payment('CLOSED') }), {
      webhookSecret: 's',
      webhookHeader: 'X-Shop-Token',
    });
    await expect(custom.verifyWebhook(notice, { 'x-shop-token': 's' })).resolves.not.toBeNull();
  });

  it('believes nothing without the secret, with another one, or with no payment named', async () => {
    const f = fakeFetch();
    await expect(
      tabby(f).verifyWebhook(notice, { 'x-auth-key': 'hook-secret' }),
    ).resolves.toBeNull();
    await expect(
      tabby(f, { webhookSecret: 'hook-secret' }).verifyWebhook(notice, { 'x-auth-key': 'other' }),
    ).resolves.toBeNull();
    await expect(
      tabby(f, { webhookSecret: 'hook-secret' }).verifyWebhook('{}', {
        'x-auth-key': 'hook-secret',
      }),
    ).resolves.toMatchObject({
      outcome: 'ignored',
    });
    expect(f.calls).toHaveLength(0);
  });
});
