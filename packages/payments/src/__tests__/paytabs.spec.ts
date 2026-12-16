import { describe, expect, it } from 'vitest';
import { hmacSha256 } from '../http';
import { PayTabs, payTabsOutcome, payTabsReturnSignature } from '../paytabs';
import type { CreatePaymentInput } from '../types';
import { fakeFetch, unreachable } from './fake-fetch';

/** PayTabs' hosted page against a stand-in: what is asked, and what each answer means. */

const input: CreatePaymentInput = {
  amount: 22_450,
  orderReference: 'INV-1001',
  returnUrl: 'https://shop.example/orders/1001/paid',
  webhookUrl: 'https://shop.example/webhooks/paytabs',
  customer: {
    givenName: 'Noura',
    surname: 'Alqahtani',
    email: 'noura@example.com',
    phone: '0551234567',
  },
  billing: {
    street1: 'King Fahd Road',
    city: 'Riyadh',
    state: 'Riyadh',
    country: 'sa',
    postcode: '12211',
  },
};

const SALE = {
  tran_ref: 'TST2234801409691',
  tran_type: 'Sale',
  cart_id: 'INV-1001',
  cart_currency: 'SAR',
  cart_amount: '224.50',
  tran_currency: 'SAR',
  tran_total: '224.50',
  payment_result: { response_status: 'A', response_code: 'G49776', response_message: 'Authorised' },
};

const paytabs = (f: ReturnType<typeof fakeFetch>) =>
  new PayTabs({ profileId: 87_654, serverKey: 'SKEY-1', fetch: f.fetch });

describe('a PayTabs payment page', () => {
  it('goes to the Saudi server with the server key as it is, and sends the payer to PayTabs’ page', async () => {
    const f = fakeFetch({
      body: { tran_ref: 'TST1', redirect_url: 'https://secure.paytabs.sa/payment/page/ABC' },
    });
    const session = await paytabs(f).createPayment({ ...input, method: 'mada' });
    expect(f.calls[0]?.url).toBe('https://secure.paytabs.sa/payment/request');
    expect(f.calls[0]?.headers.authorization).toBe('SKEY-1');
    expect(f.json()).toEqual({
      profile_id: 87_654,
      tran_type: 'sale',
      tran_class: 'ecom',
      cart_id: 'INV-1001',
      cart_description: 'INV-1001',
      cart_currency: 'SAR',
      cart_amount: '224.50',
      return: input.returnUrl,
      callback: input.webhookUrl,
      paypage_lang: 'ar',
      customer_details: {
        name: 'Noura Alqahtani',
        email: 'noura@example.com',
        phone: '+966551234567',
        street1: 'King Fahd Road',
        city: 'Riyadh',
        state: 'Riyadh',
        country: 'SA',
        zip: '12211',
      },
      payment_methods: ['mada'],
    });
    expect(session).toEqual({
      id: 'TST1',
      reference: { tranRef: 'TST1' },
      redirectUrl: 'https://secure.paytabs.sa/payment/page/ABC',
    });
    const uae = fakeFetch({ body: { tran_ref: 'T', redirect_url: 'u' } });
    await new PayTabs({
      profileId: '1',
      serverKey: 'k',
      region: 'ae',
      fetch: uae.fetch,
    }).createPayment({
      amount: 100,
      orderReference: 'X',
      returnUrl: 'https://shop.example/r',
    });
    expect(uae.calls[0]?.url).toBe('https://secure.paytabs.com/payment/request');
    expect(uae.json()).not.toHaveProperty('customer_details');
  });

  it('needs a page to come back to, and its keys', async () => {
    await expect(
      paytabs(fakeFetch()).createPayment({ ...input, returnUrl: undefined }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
    });
    await expect(
      new PayTabs({ profileId: '', serverKey: '' }).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
    });
  });

  it('passes on PayTabs’ words when it refuses', async () => {
    await expect(
      paytabs(
        fakeFetch({
          status: 400,
          body: { code: 1, message: 'Authentication failed. Check authentication header.' },
        }),
      ).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      message:
        'paytabs: refused the payment (HTTP 400, 1 Authentication failed. Check authentication header.)',
    });
  });
});

describe('asking PayTabs', () => {
  it('queries the transaction: authorised is paid, for what was taken', async () => {
    const f = fakeFetch({ body: SALE });
    expect(await paytabs(f).lookup('TST2234801409691')).toMatchObject({
      eventId: 'TST2234801409691:A',
      paymentId: 'TST2234801409691',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { tranRef: 'TST2234801409691' },
    });
    expect(f.calls[0]?.url).toBe('https://secure.paytabs.sa/payment/query');
    expect(f.json()).toEqual({ profile_id: 87_654, tran_ref: 'TST2234801409691' });
  });

  it('reads a transaction with no result yet as not paid yet', async () => {
    const event = await paytabs(
      fakeFetch({
        body: { tran_ref: 'TST1', cart_amount: '224.50', cart_currency: 'SAR', tran_total: '0' },
      }),
    ).lookup('TST1');
    expect(event).toMatchObject({ outcome: 'pending', amount: 22_450, eventId: 'TST1:none' });
  });

  it('reads every response status', () => {
    expect(payTabsOutcome('A')).toBe('succeeded');
    expect(['H', 'P'].map(payTabsOutcome)).toEqual(['pending', 'pending']);
    expect(['V', 'E', 'D', 'X'].map(payTabsOutcome)).toEqual(Array(4).fill('failed'));
  });

  it('fails when PayTabs answers about something else', async () => {
    await expect(
      paytabs(fakeFetch({ status: 400, body: { code: 2, message: 'Invalid query' } })).lookup(
        'TST1',
      ),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });
});

describe('a PayTabs refund', () => {
  const refund = { reference: { tranRef: 'TST1' }, amount: 5_000, refundReference: 'RF-1' };

  it('refunds the sale by its reference, as a transaction of its own', async () => {
    const f = fakeFetch({ body: { tran_ref: 'TST9', payment_result: { response_status: 'A' } } });
    await expect(paytabs(f).refund(refund)).resolves.toEqual({ id: 'TST9', status: 'succeeded' });
    expect(f.json()).toMatchObject({
      tran_type: 'refund',
      tran_ref: 'TST1',
      cart_id: 'RF-1',
      cart_amount: '50.00',
    });
    await expect(
      paytabs(
        fakeFetch({ body: { tran_ref: 'TST9', payment_result: { response_status: 'P' } } }),
      ).refund(refund),
    ).resolves.toEqual({
      id: 'TST9',
      status: 'pending',
    });
  });

  it('never calls a refund with no answer safe to send again', async () => {
    await expect(paytabs(fakeFetch(unreachable())).refund(refund)).rejects.toMatchObject({
      code: 'REFUND_OUTCOME_UNKNOWN',
    });
    await expect(
      paytabs(fakeFetch({ body: { tran_ref: 'TST9' } })).refund(refund),
    ).rejects.toMatchObject({ code: 'REFUND_OUTCOME_UNKNOWN' });
    await expect(
      paytabs(
        fakeFetch({ body: { tran_ref: 'TST9', payment_result: { response_status: 'D' } } }),
      ).refund(refund),
    ).rejects.toMatchObject({ code: 'REFUND_FAILED' });
    await expect(paytabs(fakeFetch()).refund({ ...refund, reference: {} })).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
  });
});

describe('a PayTabs callback', () => {
  const raw = JSON.stringify(SALE);

  it('is believed when its signature is the body’s HMAC with the server key', async () => {
    const headers = { Signature: hmacSha256('SKEY-1', raw) };
    await expect(paytabs(fakeFetch()).verifyWebhook(raw, headers)).resolves.toMatchObject({
      paymentId: 'TST2234801409691',
      outcome: 'succeeded',
      amount: 22_450,
    });
    await expect(paytabs(fakeFetch()).verifyWebhook(`${raw} `, headers)).resolves.toBeNull();
    await expect(
      paytabs(fakeFetch()).verifyWebhook(raw, { signature: hmacSha256('other', raw) }),
    ).resolves.toBeNull();
    await expect(paytabs(fakeFetch()).verifyWebhook(raw, {})).resolves.toBeNull();
  });

  it('acknowledges a refund’s callback without acting on it', async () => {
    const refund = JSON.stringify({ ...SALE, tran_type: 'Refund' });
    await expect(
      paytabs(fakeFetch()).verifyWebhook(refund, { signature: hmacSha256('SKEY-1', refund) }),
    ).resolves.toMatchObject({
      outcome: 'ignored',
    });
  });
});

describe('the return signature', () => {
  it('matches the example in PayTabs’ own documentation', () => {
    const posted = {
      acquirerMessage: '',
      acquirerRRN: '',
      cartId: 'cart_11111',
      customerEmail: 'email@domain.com',
      respCode: 'G84718',
      respMessage: 'Authorised',
      respStatus: 'A',
      signature: '7a181a32c768621eb6966107752ee70205a01f1c4403a3d13c0ff604f591f988',
      token: '',
      tranRef: 'TST2215201242166',
    };
    expect(payTabsReturnSignature(posted, 'SGJNZ96JLG-JDMKHGRWT9-RWRK2KJNRJ')).toBe(
      posted.signature,
    );
  });

  it('encodes as PHP does: spaces as +, and the marks JavaScript leaves alone', () => {
    expect(payTabsReturnSignature({ respMessage: "Not Authorised (it's)~" }, 'k')).toBe(
      hmacSha256('k', 'respMessage=Not+Authorised+%28it%27s%29%7E'),
    );
  });
});
