import { describe, expect, it } from 'vitest';
import { hmacSha256 } from '../http';
import { Tap, tapHashString, tapOutcome } from '../tap';
import type { CreatePaymentInput } from '../types';
import { fakeFetch, unreachable } from './fake-fetch';

/** Tap's charges against a stand-in: what is asked, and what each answer means. */

const input: CreatePaymentInput = {
  amount: 22_450,
  orderReference: 'INV-1001',
  returnUrl: 'https://shop.example/orders/1001/paid',
  webhookUrl: 'https://shop.example/webhooks/tap',
  customer: {
    givenName: 'Noura',
    surname: 'Alqahtani',
    email: 'noura@example.com',
    phone: '0551234567',
  },
};

const CHARGE = {
  id: 'chg_TS01',
  object: 'charge',
  status: 'CAPTURED',
  amount: 224.5,
  currency: 'SAR',
  reference: { gateway: 'gw-1', payment: 'pay-1' },
  transaction: { created: '1723481040882', url: 'https://checkout.tap.company/?mode=page&token=t' },
};

const tap = (f: ReturnType<typeof fakeFetch>) =>
  new Tap({ secretKey: 'sk_test_1', fetch: f.fetch });

describe('a Tap charge', () => {
  it('is made in riyals, for every method unless one is named, and sends the payer to Tap’s page', async () => {
    const f = fakeFetch({ body: { ...CHARGE, status: 'INITIATED' } });
    const session = await tap(f).createPayment(input);
    expect(f.calls[0]?.url).toBe('https://api.tap.company/v2/charges');
    expect(f.calls[0]?.headers).toMatchObject({
      authorization: 'Bearer sk_test_1',
      lang_code: 'ar',
    });
    expect(f.json()).toMatchObject({
      amount: 224.5,
      currency: 'SAR',
      reference: { transaction: 'INV-1001', order: 'INV-1001' },
      customer: {
        first_name: 'Noura',
        last_name: 'Alqahtani',
        email: 'noura@example.com',
        phone: { country_code: 966, number: 551_234_567 },
      },
      source: { id: 'src_all' },
      redirect: { url: input.returnUrl },
      post: { url: input.webhookUrl },
    });
    expect(session).toEqual({
      id: 'chg_TS01',
      reference: { chargeId: 'chg_TS01' },
      redirectUrl: CHARGE.transaction.url,
    });
    await tap(fakeFetch({ body: CHARGE })).createPayment({
      ...input,
      method: 'src_sa.mada',
      locale: 'en',
    });
  });

  it('needs a page to come back to, the payer’s name and a way to reach them', async () => {
    const f = fakeFetch();
    await expect(
      tap(f).createPayment({ ...input, returnUrl: undefined, customer: { phone: '011' } }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
      message: 'tap: needs returnUrl, the payer’s given name, the payer’s email or Saudi mobile',
    });
    expect(f.calls).toHaveLength(0);
  });

  it('passes on Tap’s words when it refuses', async () => {
    await expect(
      tap(
        fakeFetch({
          status: 400,
          body: { errors: [{ code: '1108', description: 'Invalid amount' }] },
        }),
      ).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      message: 'tap: refused the charge (HTTP 400, 1108 Invalid amount)',
    });
  });
});

describe('asking Tap', () => {
  it('reads the charge: captured is paid, in halalas', async () => {
    const f = fakeFetch({ body: CHARGE });
    expect(await tap(f).lookup('chg_TS01')).toMatchObject({
      eventId: 'chg_TS01:CAPTURED',
      paymentId: 'chg_TS01',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { chargeId: 'chg_TS01' },
    });
    expect(f.calls[0]?.url).toBe('https://api.tap.company/v2/charges/chg_TS01');
  });

  it('reads every status Tap gives', () => {
    expect(tapOutcome('CAPTURED')).toBe('succeeded');
    expect(['INITIATED', 'IN_PROGRESS', 'UNKNOWN'].map(tapOutcome)).toEqual([
      'pending',
      'pending',
      'pending',
    ]);
    expect(
      ['ABANDONED', 'CANCELLED', 'FAILED', 'DECLINED', 'RESTRICTED', 'VOID', 'TIMEDOUT'].map(
        tapOutcome,
      ),
    ).toEqual(Array(7).fill('failed'));
  });
});

describe('a Tap refund', () => {
  const refund = { reference: { chargeId: 'chg_TS01' }, amount: 5_000, refundReference: 'RF-1' };

  it('refunds the charge under your id, which Tap also takes as its idempotency key', async () => {
    const f = fakeFetch({ body: { id: 're_1', status: 'REFUNDED' } });
    await expect(tap(f).refund(refund)).resolves.toEqual({ id: 're_1', status: 'succeeded' });
    expect(f.calls[0]?.url).toBe('https://api.tap.company/v2/refunds');
    expect(f.json()).toEqual({
      charge_id: 'chg_TS01',
      amount: 50,
      currency: 'SAR',
      reason: 'requested_by_customer',
      reference: { merchant: 'RF-1', idempotent: 'RF-1' },
    });
    await expect(
      tap(fakeFetch({ body: { id: 're_1', status: 'PENDING' } })).refund(refund),
    ).resolves.toEqual({
      id: 're_1',
      status: 'pending',
    });
  });

  it('lets a refund with no answer be sent again, since Tap will not make it twice', async () => {
    await expect(tap(fakeFetch(unreachable())).refund(refund)).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_UNREACHABLE',
      retriable: true,
    });
    await expect(tap(fakeFetch({ body: {} })).refund(refund)).rejects.toMatchObject({
      retriable: true,
    });
    await expect(
      tap(fakeFetch({ status: 400, body: { errors: [] } })).refund(refund),
    ).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
    await expect(tap(fakeFetch()).refund({ ...refund, reference: {} })).rejects.toMatchObject({
      code: 'REFUND_FAILED',
    });
  });
});

describe('a Tap webhook', () => {
  const signed = (object: Record<string, unknown>) => ({
    raw: JSON.stringify(object),
    headers: { hashstring: tapHashString(object, 'sk_test_1') },
  });

  it('signs the charge’s fields in the currency’s decimals, as Tap documents', () => {
    expect(tapHashString(CHARGE, 'k')).toBe(
      hmacSha256(
        'k',
        'x_idchg_TS01x_amount224.50x_currencySARx_gateway_referencegw-1x_payment_referencepay-1' +
          'x_statusCAPTUREDx_created1723481040882',
      ),
    );
    const kwd = { ...CHARGE, amount: 1.5, currency: 'KWD', reference: {} };
    expect(tapHashString(kwd, 'k')).toBe(
      hmacSha256(
        'k',
        'x_idchg_TS01x_amount1.500x_currencyKWDx_gateway_referencex_payment_reference' +
          'x_statusCAPTUREDx_created1723481040882',
      ),
    );
  });

  it('is believed only when its hashstring is the charge’s', async () => {
    const { raw, headers } = signed(CHARGE);
    await expect(tap(fakeFetch()).verifyWebhook(raw, headers)).resolves.toMatchObject({
      paymentId: 'chg_TS01',
      outcome: 'succeeded',
      amount: 22_450,
    });
    await expect(
      tap(fakeFetch()).verifyWebhook(raw.replace('224.5', '1'), headers),
    ).resolves.toBeNull();
    await expect(tap(fakeFetch()).verifyWebhook(raw, {})).resolves.toBeNull();
    await expect(new Tap({ secretKey: '' }).verifyWebhook(raw, headers)).resolves.toBeNull();
  });

  it('acknowledges a refund’s webhook without acting on it', async () => {
    const { raw, headers } = signed({
      id: 're_1',
      object: 'refund',
      status: 'REFUNDED',
      amount: 50,
      currency: 'SAR',
      created: '1',
    });
    await expect(tap(fakeFetch()).verifyWebhook(raw, headers)).resolves.toMatchObject({
      outcome: 'ignored',
    });
  });
});
