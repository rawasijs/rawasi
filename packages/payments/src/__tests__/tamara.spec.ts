import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Tamara, tamaraOutcome } from '../tamara';
import type { CreatePaymentInput } from '../types';
import { fakeFetch, unreachable } from './fake-fetch';

/** Tamara against a stand-in: what is asked, and what each answer means. */

const NOW = new Date('2026-12-16T09:00:00Z');

const input: CreatePaymentInput = {
  amount: 22_450,
  orderReference: 'INV-1001',
  description: 'Order 1001',
  returnUrl: 'https://shop.example/orders/1001/paid',
  vatAmount: 2_928,
  customer: {
    givenName: 'Noura',
    surname: 'Alqahtani',
    email: 'noura@example.com',
    phone: '055 123 4567',
  },
  shipping: {
    street1: 'King Fahd Road',
    city: 'Riyadh',
    state: 'Riyadh',
    country: 'SA',
    postcode: '12211',
  },
  items: [{ reference: 'SKU-1', name: 'Kettle', quantity: 2, unitAmount: 11_225 }],
  // 21:30 UTC is already the next day in Riyadh.
  history: {
    registeredAt: '2025-02-28T21:30:00Z',
    paidOrders: 3,
    lastPaidAt: '2026-11-02T08:00:00Z',
  },
};

const order = (status: string, extra: Record<string, unknown> = {}) => ({
  order_id: 'ord-1',
  status,
  total_amount: { amount: 224.5, currency: 'SAR' },
  captured_amount: { amount: 0, currency: 'SAR' },
  ...extra,
});

const tamara = (f: ReturnType<typeof fakeFetch>, notificationToken?: string) =>
  new Tamara({
    apiToken: 'api-token',
    notificationToken,
    test: true,
    now: () => NOW,
    fetch: f.fetch,
  });

/** A token as Tamara signs one: HS256 with the notification token. */
function token(secret: string, claims: Record<string, unknown>, alg = 'HS256'): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${part({ typ: 'JWT', alg })}.${part(claims)}`;
  return `${unsigned}.${createHmac('sha256', secret).update(unsigned).digest('base64url')}`;
}

describe('a Tamara checkout', () => {
  it('goes to the sandbox with the API token, and carries the order and the payer’s history', async () => {
    const f = fakeFetch({
      body: {
        order_id: 'ord-1',
        checkout_id: 'chk-1',
        checkout_url: 'https://checkout.tamara.co/checkout/chk-1',
        status: 'new',
      },
    });
    const session = await tamara(f).createPayment(input);
    expect(f.calls[0]?.url).toBe('https://api-sandbox.tamara.co/checkout');
    expect(f.calls[0]?.headers.authorization).toBe('Bearer api-token');
    expect(f.json()).toMatchObject({
      total_amount: { amount: 224.5, currency: 'SAR' },
      shipping_amount: { amount: 0, currency: 'SAR' },
      tax_amount: { amount: 29.28, currency: 'SAR' },
      order_reference_id: 'INV-1001',
      items: [
        {
          name: 'Kettle',
          quantity: 2,
          reference_id: 'SKU-1',
          sku: 'SKU-1',
          unit_price: { amount: 112.25, currency: 'SAR' },
          total_amount: { amount: 224.5, currency: 'SAR' },
        },
      ],
      consumer: {
        first_name: 'Noura',
        last_name: 'Alqahtani',
        phone_number: '+966551234567',
        email: 'noura@example.com',
      },
      country_code: 'SA',
      description: 'Order 1001',
      merchant_url: { success: input.returnUrl, failure: input.returnUrl, cancel: input.returnUrl },
      shipping_address: {
        city: 'Riyadh',
        region: 'Riyadh',
        line1: 'King Fahd Road',
        country_code: 'SA',
        postal_code: '12211',
      },
      platform: 'web',
      is_mobile: false,
      locale: 'ar_SA',
      risk_assessment: {
        is_premium_customer: false,
        account_creation_date: '01-03-2025',
        total_order_count: 3,
        date_first_paid: null,
        date_last_paid: '02-11-2026',
      },
    });
    expect(session).toEqual({
      id: 'ord-1',
      reference: { orderId: 'ord-1' },
      redirectUrl: 'https://checkout.tamara.co/checkout/chk-1',
    });
    const live = fakeFetch({ body: { order_id: 'o', checkout_url: 'u' } });
    await new Tamara({ apiToken: 't', fetch: live.fetch }).createPayment({
      ...input,
      locale: 'en',
    });
    expect(live.calls[0]?.url).toBe('https://api.tamara.co/checkout');
    expect(live.json().locale).toBe('en_US');
  });

  it('names what Tamara needs that the payment does not have, before asking', async () => {
    const f = fakeFetch();
    await expect(
      tamara(f).createPayment({ amount: 100, orderReference: 'X', customer: { givenName: 'A' } }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
      message:
        'tamara: needs returnUrl, the payer’s given name and surname, the payer’s phone, the order’s lines, the payer’s history with you',
    });
    expect(f.calls).toHaveLength(0);
  });

  it('passes on Tamara’s words when it refuses', async () => {
    await expect(
      tamara(
        fakeFetch({
          status: 400,
          body: {
            message: 'Invalid country code',
            errors: [{ error_code: 'missing_country_code' }],
          },
        }),
      ).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      message: 'tamara: refused the checkout (HTTP 400, Invalid country code missing_country_code)',
    });
  });
});

describe('asking Tamara', () => {
  it('authorises an approved order, after which Tamara counts it paid', async () => {
    const f = fakeFetch(
      { body: order('approved') },
      { body: { order_id: 'ord-1', status: 'authorised' } },
    );
    const event = await tamara(f).lookup('ord-1');
    expect(f.calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'GET https://api-sandbox.tamara.co/orders/ord-1',
      'POST https://api-sandbox.tamara.co/orders/ord-1/authorise',
    ]);
    expect(event).toMatchObject({
      eventId: 'ord-1:authorised',
      paymentId: 'ord-1',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { orderId: 'ord-1' },
    });
  });

  it('asks again when the authorisation is refused, as when another call authorised it first', async () => {
    const f = fakeFetch(
      { body: order('approved') },
      {
        status: 409,
        body: { message: 'cannot be moved', errors: [{ error_code: 'transition_not_allowed' }] },
      },
      { body: order('authorised') },
    );
    expect((await tamara(f).lookup('ord-1')).outcome).toBe('succeeded');
    expect(f.calls).toHaveLength(3);
  });

  it('reads every status Tamara gives', async () => {
    expect((await tamara(fakeFetch({ body: order('new') })).lookup('ord-1')).outcome).toBe(
      'pending',
    );
    expect(['declined', 'expired'].map(tamaraOutcome)).toEqual(['failed', 'failed']);
    expect(['fully_captured', 'fully_refunded', 'canceled', 'updated'].map(tamaraOutcome)).toEqual(
      Array(4).fill('succeeded'),
    );
    await expect(
      tamara(fakeFetch({ status: 404, body: { message: 'Order is not found' } })).lookup('ord-1'),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });
});

describe('a Tamara refund', () => {
  const refund = { reference: { orderId: 'ord-1' }, amount: 5_000, refundReference: 'RF-1' };

  it('refunds a captured order under your id as Tamara’s idempotency key', async () => {
    const f = fakeFetch(
      { body: order('fully_captured', { captured_amount: { amount: 224.5, currency: 'SAR' } }) },
      { body: { refund_id: 'ref-1', status: 'partially_refunded' } },
    );
    await expect(tamara(f).refund(refund)).resolves.toEqual({ id: 'ref-1', status: 'succeeded' });
    expect(f.calls[1]?.url).toBe('https://api-sandbox.tamara.co/payments/simplified-refund/ord-1');
    expect(f.calls[1]?.headers['x-idempotency-key']).toBe('RF-1');
    expect(f.json(1)).toEqual({
      total_amount: { amount: 50, currency: 'SAR' },
      comment: 'Refund RF-1',
      merchant_refund_id: 'RF-1',
    });
  });

  it('cancels the amount of an order not captured yet, which gives the payer back the same', async () => {
    const f = fakeFetch(
      { body: order('authorised') },
      { body: { cancel_id: 'can-1', status: 'updated' } },
    );
    await expect(tamara(f).refund(refund)).resolves.toEqual({ id: 'can-1', status: 'succeeded' });
    expect(f.calls[1]?.url).toBe('https://api-sandbox.tamara.co/orders/ord-1/cancel');
    expect(f.json(1)).toEqual({ total_amount: { amount: 50, currency: 'SAR' } });
  });

  it('may be sent again after no answer; a refusal is final', async () => {
    await expect(
      tamara(fakeFetch({ body: order('authorised') }, unreachable())).refund(refund),
    ).rejects.toMatchObject({
      retriable: true,
    });
    await expect(
      tamara(
        fakeFetch(
          { body: order('authorised') },
          { status: 400, body: { message: 'total_amount is invalid' } },
        ),
      ).refund(refund),
    ).rejects.toMatchObject({ code: 'REFUND_FAILED' });
    await expect(tamara(fakeFetch()).refund({ ...refund, reference: {} })).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
  });
});

describe('a Tamara webhook', () => {
  const notice = (event_type: string) =>
    JSON.stringify({ order_id: 'ord-1', order_reference_id: 'INV-1001', event_type, data: [] });
  const fresh = { iat: NOW.getTime() / 1000 - 60, exp: NOW.getTime() / 1000 + 840, iss: 'Tamara' };

  it('is believed with a token signed by your notification token, and then the order is asked for', async () => {
    const f = fakeFetch({ body: order('approved') }, { body: { status: 'authorised' } });
    const event = await tamara(f, 'notify-secret').verifyWebhook(notice('order_approved'), {
      Authorization: `Bearer ${token('notify-secret', fresh)}`,
    });
    expect(event).toMatchObject({ paymentId: 'ord-1', outcome: 'succeeded' });
  });

  it('believes no token signed with another secret, expired, of another kind, or missing', async () => {
    const f = fakeFetch();
    const driver = tamara(f, 'notify-secret');
    const bearer = (t: string) => ({ authorization: `Bearer ${t}` });
    await expect(
      driver.verifyWebhook(notice('order_approved'), bearer(token('other', fresh))),
    ).resolves.toBeNull();
    await expect(
      driver.verifyWebhook(
        notice('order_approved'),
        bearer(token('notify-secret', { ...fresh, exp: NOW.getTime() / 1000 - 1 })),
      ),
    ).resolves.toBeNull();
    await expect(
      driver.verifyWebhook(notice('order_approved'), bearer(token('notify-secret', fresh, 'none'))),
    ).resolves.toBeNull();
    await expect(driver.verifyWebhook(notice('order_approved'), {})).resolves.toBeNull();
    await expect(
      tamara(f).verifyWebhook(notice('order_approved'), bearer(token('notify-secret', fresh))),
    ).resolves.toBeNull();
    expect(f.calls).toHaveLength(0);
  });

  it('acknowledges captures, refunds and cancellations without asking', async () => {
    const f = fakeFetch();
    const headers = { authorization: `Bearer ${token('notify-secret', fresh)}` };
    for (const type of ['order_captured', 'order_refunded', 'order_canceled']) {
      await expect(
        tamara(f, 'notify-secret').verifyWebhook(notice(type), headers),
      ).resolves.toMatchObject({
        outcome: 'ignored',
        eventId: `${type}:ord-1`,
      });
    }
    expect(f.calls).toHaveLength(0);
  });
});
