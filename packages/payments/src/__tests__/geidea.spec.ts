import { describe, expect, it } from 'vitest';
import { Geidea, geideaOutcome, geideaTimestamp } from '../geidea';
import { hmacSha256 } from '../http';
import type { CreatePaymentInput } from '../types';
import { fakeFetch, unreachable } from './fake-fetch';

/** Geidea's hosted checkout against a stand-in: what is asked, and what each answer means. */

const NOW = new Date('2026-12-16T13:05:09Z');

const input: CreatePaymentInput = {
  amount: 22_450,
  orderReference: 'INV-1001',
  returnUrl: 'https://shop.example/orders/1001/paid',
  webhookUrl: 'https://shop.example/webhooks/geidea',
  customer: {
    givenName: 'Noura',
    surname: 'Alqahtani',
    email: 'noura@example.com',
    phone: '0551234567',
  },
  billing: { street1: 'King Fahd Road', city: 'Riyadh', country: 'SA', postcode: '12211' },
};

const ORDER = {
  orderId: 'ord-9',
  merchantReferenceId: 'our-id',
  amount: 224.5,
  totalAmount: 224.5,
  currency: 'SAR',
  status: 'Success',
  detailedStatus: 'Paid',
};

const geidea = (f: ReturnType<typeof fakeFetch>) =>
  new Geidea({ publicKey: 'pk-1', apiPassword: 'pw-1', now: () => NOW, fetch: f.fetch });

describe('Geidea’s timestamp', () => {
  it('is written as Geidea writes it, in UTC', () => {
    expect(geideaTimestamp(NOW)).toBe('12/16/2026 1:05:09 PM');
    expect(geideaTimestamp(new Date('2024-02-21T05:16:48Z'))).toBe('2/21/2024 5:16:48 AM');
    expect(geideaTimestamp(new Date('2024-02-21T00:00:01Z'))).toBe('2/21/2024 12:00:01 AM');
    expect(geideaTimestamp(new Date('2024-02-21T12:30:00Z'))).toBe('2/21/2024 12:30:00 PM');
  });
});

describe('a Geidea session', () => {
  it('is signed with the API password and sends the payer to Geidea’s page', async () => {
    const f = fakeFetch({ body: { session: { id: 'ses-1' }, responseCode: '000' } });
    const session = await geidea(f).createPayment(input);
    const call = f.calls[0];
    expect(call?.url).toBe(
      'https://api.ksamerchant.geidea.net/payment-intent/api/v2/direct/session',
    );
    expect(call?.headers.authorization).toBe(
      `Basic ${Buffer.from('pk-1:pw-1').toString('base64')}`,
    );
    const body = f.json();
    const id = session.id;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(body).toMatchObject({
      amount: 224.5,
      currency: 'SAR',
      timestamp: '12/16/2026 1:05:09 PM',
      merchantReferenceId: id,
      signature: hmacSha256('pw-1', `pk-1224.50SAR${id}12/16/2026 1:05:09 PM`, 'base64'),
      paymentOperation: 'Pay',
      language: 'ar',
      callbackUrl: input.webhookUrl,
      returnUrl: input.returnUrl,
      customer: {
        email: 'noura@example.com',
        phoneNumber: '551234567',
        phoneCountryCode: '+966',
        firstName: 'Noura',
        lastName: 'Alqahtani',
        address: {
          billing: {
            country: 'SAU',
            city: 'Riyadh',
            street: 'King Fahd Road',
            postalCode: '12211',
          },
        },
      },
      appearance: { uiMode: 'redirection' },
    });
    expect(session).toEqual({
      id,
      reference: { merchantReferenceId: id, callbackUrl: input.webhookUrl },
      redirectUrl: 'https://www.ksamerchant.geidea.net/hpp/checkout/?ses-1',
    });
  });

  it('needs your webhook, where Geidea sends every result, and its keys', async () => {
    const f = fakeFetch();
    await expect(
      geidea(f).createPayment({ ...input, webhookUrl: undefined }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
    });
    await expect(
      new Geidea({ publicKey: '', apiPassword: '' }).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
    });
    expect(f.calls).toHaveLength(0);
  });

  it('passes on Geidea’s words when it refuses', async () => {
    await expect(
      geidea(
        fakeFetch({
          status: 400,
          body: {
            responseCode: '100',
            detailedResponseCode: '100.012',
            detailedResponseMessage: 'Invalid signature',
          },
        }),
      ).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      message: 'geidea: refused the session (HTTP 400, 100.012 Invalid signature)',
    });
  });
});

describe('asking Geidea', () => {
  it('finds the order made under the payment’s reference', async () => {
    const f = fakeFetch({ body: { order: ORDER, responseCode: '000' } });
    expect(await geidea(f).lookup('our-id')).toMatchObject({
      eventId: 'ord-9:Success:Paid',
      paymentId: 'our-id',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { merchantReferenceId: 'our-id', orderId: 'ord-9' },
    });
    expect(f.calls[0]?.url).toBe(
      'https://api.ksamerchant.geidea.net/pgw/api/v1/direct/order?MerchantReferenceId=our-id',
    );
  });

  it('reads no order yet as not paid yet', async () => {
    expect((await geidea(fakeFetch({ status: 404, body: {} })).lookup('our-id')).outcome).toBe(
      'pending',
    );
    expect(
      (await geidea(fakeFetch({ body: { responseCode: '000' } })).lookup('our-id')).outcome,
    ).toBe('pending');
    await expect(
      geidea(fakeFetch({ status: 400, body: { responseCode: '400' } })).lookup('our-id'),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });

  it('reads Geidea’s statuses', () => {
    expect(geideaOutcome('Success', 'Paid')).toBe('succeeded');
    expect(geideaOutcome('Success', 'Authorized')).toBe('pending');
    expect(geideaOutcome('Failed', 'OrderFailed')).toBe('failed');
    expect(geideaOutcome('InProgress')).toBe('pending');
  });
});

describe('a Geidea refund', () => {
  const refund = {
    reference: { orderId: 'ord-9', callbackUrl: 'https://shop.example/webhooks/geidea' },
    amount: 5_000,
    refundReference: 'RF-1',
  };

  it('is signed as Geidea asks: time, public key, amount, order', async () => {
    const f = fakeFetch({ body: { responseCode: '000', order: ORDER } });
    await expect(geidea(f).refund(refund)).resolves.toEqual({ id: 'ord-9', status: 'succeeded' });
    expect(f.calls[0]?.url).toBe('https://api.ksamerchant.geidea.net/pgw/api/v2/direct/refund');
    expect(f.json()).toEqual({
      orderId: 'ord-9',
      refundAmount: 50,
      timestamp: '12/16/2026 1:05:09 PM',
      signature: hmacSha256('pw-1', '12/16/2026 1:05:09 PMpk-150.00ord-9', 'base64'),
      callbackUrl: refund.reference.callbackUrl,
    });
  });

  it('never calls a refund with no answer safe to send again', async () => {
    await expect(geidea(fakeFetch(unreachable())).refund(refund)).rejects.toMatchObject({
      code: 'REFUND_OUTCOME_UNKNOWN',
    });
    await expect(geidea(fakeFetch({ body: {} })).refund(refund)).rejects.toMatchObject({
      code: 'REFUND_OUTCOME_UNKNOWN',
    });
    await expect(
      geidea(
        fakeFetch({ body: { responseCode: '800', detailedResponseMessage: 'Refund failed' } }),
      ).refund(refund),
    ).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
    await expect(geidea(fakeFetch()).refund({ ...refund, reference: {} })).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
  });
});

describe('a Geidea callback', () => {
  it('is a notice: the order it names is asked for with your key', async () => {
    const f = fakeFetch({ body: { order: ORDER, responseCode: '000' } });
    const callback = JSON.stringify({
      order: { ...ORDER, status: 'Failed' },
      signature: 'anything',
    });
    // What the callback claims is not taken: Geidea's answer says paid.
    await expect(geidea(f).verifyWebhook(callback, {})).resolves.toMatchObject({
      outcome: 'succeeded',
      paymentId: 'our-id',
    });
  });

  it('believes nothing that names no payment', async () => {
    const f = fakeFetch();
    await expect(geidea(f).verifyWebhook('{"order":{}}', {})).resolves.toBeNull();
    await expect(geidea(f).verifyWebhook('not json', {})).resolves.toBeNull();
    expect(f.calls).toHaveLength(0);
  });
});
