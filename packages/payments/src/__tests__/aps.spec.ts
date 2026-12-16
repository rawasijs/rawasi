import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Aps, apsOutcome, apsSignature, type ApsConfig } from '../aps';
import type { CreatePaymentInput } from '../types';
import { fakeFetch, unreachable } from './fake-fetch';

/** Amazon Payment Services (PayFort) against a stand-in: what is asked, and what each answer means. */

const config: ApsConfig = {
  accessCode: 'access-1',
  merchantIdentifier: 'merchant-1',
  requestPhrase: 'request-phrase',
  responsePhrase: 'response-phrase',
};

const input: CreatePaymentInput = {
  amount: 22_450,
  orderReference: 'INV/1001',
  description: 'Order 1001',
  returnUrl: 'https://shop.example/orders/1001/paid',
  method: 'MADA',
  customer: { email: 'noura@example.com' },
};

const aps = (f: ReturnType<typeof fakeFetch>, extra: Partial<ApsConfig> = {}) =>
  new Aps({ ...config, test: true, fetch: f.fetch, ...extra });

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('the APS signature', () => {
  it('is the phrase, the sorted name=value pairs with nothing between, and the phrase again, hashed', () => {
    const params = {
      merchant_reference: 'ORD-1',
      command: 'PURCHASE',
      amount: '2000',
      access_code: 'SILgpo7pWbmzuURp2qri',
      signature: 'left out',
    };
    expect(apsSignature(params, 'MySecretKey123')).toBe(
      sha256(
        'MySecretKey123access_code=SILgpo7pWbmzuURp2qriamount=2000command=PURCHASEmerchant_reference=ORD-1MySecretKey123',
      ),
    );
    expect(apsSignature(params, 'p', 'sha512')).toBe(
      createHash('sha512')
        .update(
          'paccess_code=SILgpo7pWbmzuURp2qriamount=2000command=PURCHASEmerchant_reference=ORD-1p',
        )
        .digest('hex'),
    );
  });

  it('keeps empty values and leaves out null ones', () => {
    expect(apsSignature({ b: '', a: null, c: 5 }, 'p')).toBe(sha256('pb=c=5p'));
  });
});

describe('an APS payment page', () => {
  it('is a signed form for the payer’s browser, under a reference unique to this payment', async () => {
    const f = fakeFetch();
    const session = await aps(f).createPayment(input);
    expect(f.calls).toHaveLength(0);
    expect(session.id).toMatch(/^INV-1001-[0-9a-f]{8}$/);
    const fields = session.form?.fields ?? {};
    expect(session.form?.action).toBe('https://sbcheckout.payfort.com/FortAPI/paymentPage');
    expect(fields).toMatchObject({
      command: 'PURCHASE',
      access_code: 'access-1',
      merchant_identifier: 'merchant-1',
      merchant_reference: session.id,
      amount: '22450',
      currency: 'SAR',
      language: 'ar',
      customer_email: 'noura@example.com',
      return_url: input.returnUrl,
      order_description: 'Order 1001',
      payment_option: 'MADA',
    });
    const { signature, ...signed } = fields;
    expect(signature).toBe(apsSignature(signed, 'request-phrase'));
    expect(session.reference).toEqual({ merchantReference: session.id });
    const live = await aps(f, { test: false }).createPayment(input);
    expect(live.form?.action).toBe('https://checkout.payfort.com/FortAPI/paymentPage');
  });

  it('needs the payer’s email, and every key', async () => {
    await expect(aps(fakeFetch()).createPayment({ ...input, customer: {} })).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
    });
    await expect(
      aps(fakeFetch(), { responsePhrase: '' }).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
    });
  });
});

describe('asking APS', () => {
  it('checks the status under the payment’s reference, signed', async () => {
    const f = fakeFetch({
      body: {
        status: '12',
        response_code: '12000',
        transaction_status: '14',
        transaction_code: '14000',
        fort_id: '1492954354',
        captured_amount: '22450',
      },
    });
    expect(await aps(f).lookup('INV-1001-abcd1234')).toMatchObject({
      eventId: 'INV-1001-abcd1234:14',
      paymentId: 'INV-1001-abcd1234',
      outcome: 'succeeded',
      amount: 22_450,
      reference: { merchantReference: 'INV-1001-abcd1234', fortId: '1492954354' },
    });
    expect(f.calls[0]?.url).toBe('https://sbpaymentservices.payfort.com/FortAPI/paymentApi');
    const { signature, ...sent } = f.json() as Record<string, string>;
    expect(sent).toEqual({
      query_command: 'CHECK_STATUS',
      merchant_reference: 'INV-1001-abcd1234',
      language: 'en',
      access_code: 'access-1',
      merchant_identifier: 'merchant-1',
    });
    expect(signature).toBe(apsSignature(sent, 'request-phrase'));
  });

  it('reads a failed check as no transaction yet: the payer has not paid', async () => {
    const event = await aps(fakeFetch({ body: { status: '11', response_code: '11021' } })).lookup(
      'INV-1',
    );
    expect(event).toMatchObject({ outcome: 'pending', eventId: 'INV-1:none' });
  });

  it('reads APS’ transaction statuses', () => {
    expect(['14', '04', '06'].map(apsOutcome)).toEqual(['succeeded', 'succeeded', 'succeeded']);
    expect(['19', '20', '15', '40'].map(apsOutcome)).toEqual(Array(4).fill('pending'));
    expect(['13', '00', '03'].map(apsOutcome)).toEqual(Array(3).fill('failed'));
  });
});

describe('an APS refund', () => {
  const refund = {
    reference: { merchantReference: 'INV-1001-abcd1234', fortId: '1492954354' },
    amount: 5_000,
    refundReference: 'RF 1',
  };

  it('refunds by the payment’s reference, signed', async () => {
    const f = fakeFetch({ body: { status: '06', response_code: '06000', fort_id: '1492954399' } });
    await expect(aps(f).refund(refund)).resolves.toEqual({ id: '1492954399', status: 'succeeded' });
    const { signature, ...sent } = f.json() as Record<string, string>;
    expect(sent).toMatchObject({
      command: 'REFUND',
      merchant_reference: 'INV-1001-abcd1234',
      fort_id: '1492954354',
      amount: '5000',
      currency: 'SAR',
      maintenance_reference: 'RF-1',
    });
    expect(signature).toBe(apsSignature(sent, 'request-phrase'));
  });

  it('never calls a refund with no answer safe to send again', async () => {
    await expect(aps(fakeFetch(unreachable())).refund(refund)).rejects.toMatchObject({
      code: 'REFUND_OUTCOME_UNKNOWN',
    });
    await expect(aps(fakeFetch({ body: {} })).refund(refund)).rejects.toMatchObject({
      code: 'REFUND_OUTCOME_UNKNOWN',
    });
    await expect(
      aps(fakeFetch({ body: { status: '07', response_code: '07006' } })).refund(refund),
    ).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
    await expect(aps(fakeFetch()).refund({ ...refund, reference: {} })).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
  });
});

describe('an APS webhook', () => {
  const feedback = (command: string, extra: Record<string, unknown> = {}) => {
    const fields: Record<string, unknown> = {
      command,
      merchant_reference: 'INV-1001-abcd1234',
      amount: '22450',
      currency: 'SAR',
      status: '14',
      response_code: '14000',
      fort_id: '1492954354',
      ...extra,
    };
    return JSON.stringify({ ...fields, signature: apsSignature(fields, 'response-phrase') });
  };

  it('is believed when signed with the response phrase', async () => {
    await expect(aps(fakeFetch()).verifyWebhook(feedback('PURCHASE'), {})).resolves.toMatchObject({
      paymentId: 'INV-1001-abcd1234',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { merchantReference: 'INV-1001-abcd1234', fortId: '1492954354' },
    });
    const tampered = feedback('PURCHASE').replace('"status":"14"', '"status":"13"');
    await expect(aps(fakeFetch()).verifyWebhook(tampered, {})).resolves.toBeNull();
    await expect(
      aps(fakeFetch(), { responsePhrase: 'other' }).verifyWebhook(feedback('PURCHASE'), {}),
    ).resolves.toBeNull();
    await expect(aps(fakeFetch()).verifyWebhook('not json', {})).resolves.toBeNull();
  });

  it('acknowledges a refund’s feedback without acting on it', async () => {
    await expect(
      aps(fakeFetch()).verifyWebhook(feedback('REFUND', { status: '06' }), {}),
    ).resolves.toMatchObject({
      outcome: 'ignored',
    });
  });
});
