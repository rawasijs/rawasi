import { createCipheriv, randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { HyperPay, hyperPayOutcome, type HyperPayConfig } from '../hyperpay';
import type { CreatePaymentInput } from '../types';

/** HyperPay against a fetch that stands in for it: what is asked, and what each answer means. */

const config: HyperPayConfig = {
  accessToken: 'test-token',
  entities: { mada: 'ent-mada', card: 'ent-card' },
};

const input: CreatePaymentInput = {
  amount: 22_450,
  orderReference: 'INV-1001',
  method: 'mada',
  customer: { email: 'payer@example.com', givenName: 'Noura', surname: 'Alqahtani' },
  billing: {
    street1: 'King Fahd Road',
    city: 'Riyadh',
    state: 'Riyadh',
    country: 'SA',
    postcode: '',
  },
};

const CHECKOUT = { result: { code: '000.200.100' }, id: 'CO1.uat01', integrity: 'sha384-abc' };

function hyperpay(
  options: { test?: boolean; answer?: unknown; status?: number; webhookKey?: string } = {},
) {
  const fetchImpl = vi.fn(() =>
    Promise.resolve(
      new Response(JSON.stringify(options.answer ?? CHECKOUT), { status: options.status ?? 200 }),
    ),
  );
  const driver = new HyperPay({
    ...config,
    test: options.test,
    webhookKey: options.webhookKey,
    fetch: fetchImpl,
  });
  const call = (index = 0) =>
    fetchImpl.mock.calls[index] as unknown as [
      string,
      RequestInit & { headers: Record<string, string> },
    ];
  const form = (index = 0) => new URLSearchParams(call(index)[1].body as string);
  return { driver, fetchImpl, call, form };
}

describe('a HyperPay checkout', () => {
  it('charges the entity of the chosen method, under your own reference, and asks for the script’s hash', async () => {
    const { driver, call, form } = hyperpay();
    await driver.createPayment(input);
    const [url, init] = call();
    expect(url).toBe('https://eu-prod.oppwa.com/v1/checkouts');
    expect(init.method).toBe('POST');
    expect(init.headers.authorization).toBe('Bearer test-token');
    expect(form().get('entityId')).toBe('ent-mada');
    expect(form().get('merchantTransactionId')).toBe('INV-1001');
    expect(form().get('paymentType')).toBe('DB');
    expect(form().get('currency')).toBe('SAR');
    expect(form().get('integrity')).toBe('true');

    const card = hyperpay();
    await card.driver.createPayment({ ...input, method: 'card' });
    expect(card.form().get('entityId')).toBe('ent-card');
    const plain = hyperpay();
    await plain.driver.createPayment({ ...input, method: undefined });
    expect(plain.form().get('entityId')).toBe('ent-mada');
  });

  it('sends the exact amount live, and whole riyals with the test flags on the test server', async () => {
    const live = hyperpay();
    await live.driver.createPayment(input);
    expect(live.form().get('amount')).toBe('224.50');
    expect(live.form().has('testMode')).toBe(false);

    const test = hyperpay({ test: true });
    await test.driver.createPayment(input);
    expect(test.call()[0]).toBe('https://eu-test.oppwa.com/v1/checkouts');
    expect(test.form().get('amount')).toBe('224.00');
    expect(test.form().get('testMode')).toBe('EXTERNAL');
    expect(test.form().get('customParameters[3DS2_enrolled]')).toBe('true');

    const small = hyperpay({ test: true });
    await small.driver.createPayment({ ...input, amount: 50 });
    expect(small.form().get('amount')).toBe('1.00');
  });

  it('sends who pays and where, and leaves out what it was not given', async () => {
    const { driver, form } = hyperpay();
    await driver.createPayment(input);
    expect(form().get('customer.email')).toBe('payer@example.com');
    expect(form().get('customer.givenName')).toBe('Noura');
    expect(form().get('billing.country')).toBe('SA');
    expect(form().has('billing.postcode')).toBe(false);
  });

  it('gives what your pay page draws, and the reference to keep', async () => {
    const { driver } = hyperpay({ test: true });
    await expect(driver.createPayment(input)).resolves.toEqual({
      id: 'CO1.uat01',
      reference: { method: 'mada' },
      widget: {
        scriptUrl: 'https://eu-test.oppwa.com/v1/paymentWidgets.js?checkoutId=CO1.uat01',
        integrity: 'sha384-abc',
        brands: 'MADA',
      },
    });
  });

  it('fails with HyperPay’s words when it does not make the checkout', async () => {
    const { driver } = hyperpay({
      answer: { result: { code: '200.300.404', description: 'invalid or missing parameter' } },
      status: 400,
    });
    await expect(driver.createPayment(input)).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      retriable: false,
      message:
        'hyperpay: refused the checkout (HTTP 400, 200.300.404 invalid or missing parameter)',
    });
  });

  it('refuses a method it has no entity for, or does not know, without asking HyperPay', async () => {
    const fetchImpl = vi.fn();
    const madaOnly = new HyperPay({
      accessToken: 't',
      entities: { mada: 'ent-mada' },
      fetch: fetchImpl,
    });
    await expect(madaOnly.createPayment({ ...input, method: 'card' })).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
    });
    await expect(madaOnly.createPayment({ ...input, method: 'applepay' })).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('what a HyperPay result code means', () => {
  it.each([
    ['000.000.000', 'succeeded'],
    ['000.100.110', 'succeeded'],
    ['000.400.000', 'succeeded'],
    ['000.200.000', 'pending'],
    ['800.400.500', 'pending'],
    ['800.100.151', 'failed'],
    ['100.390.112', 'failed'],
    ['', 'failed'],
  ])('%s is %s', (code, outcome) => expect(hyperPayOutcome(code)).toBe(outcome));
});

describe('asking HyperPay what became of a checkout', () => {
  it('asks with the entity it was opened with, and gives the reference a refund needs', async () => {
    const { driver, call } = hyperpay({
      answer: { id: 'pay-9', result: { code: '000.000.000' }, amount: '224.50', currency: 'SAR' },
    });
    const event = await driver.lookup('CO1', { method: 'card' });
    const [url, init] = call();
    expect(url).toBe('https://eu-prod.oppwa.com/v1/checkouts/CO1/payment?entityId=ent-card');
    expect(init.method).toBe('GET');
    expect(event).toMatchObject({
      eventId: 'pay-9:000.000.000',
      eventType: '000.000.000',
      paymentId: 'CO1',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { method: 'card', paymentId: 'pay-9' },
    });
  });

  it('takes a decline answered with a 4xx for an answer, and does not check test-server amounts', async () => {
    const { driver } = hyperpay({
      test: true,
      answer: { id: 'pay-9', result: { code: '800.100.151' }, amount: '224.00', currency: 'SAR' },
      status: 400,
    });
    const event = await driver.lookup('CO1');
    expect(event.outcome).toBe('failed');
    expect(event.amount).toBeUndefined();
  });

  it('never reads a refused token as a declined payment', async () => {
    const { driver } = hyperpay({
      answer: {
        result: { code: '800.900.300', description: 'invalid authentication information' },
      },
      status: 401,
    });
    await expect(driver.lookup('CO1')).rejects.toMatchObject({ code: 'PAYMENT_NOT_CONFIGURED' });
  });

  it('fails, to be asked again, when HyperPay is busy, failing or silent', async () => {
    await expect(
      hyperpay({ answer: { result: { code: '800.120.100' } }, status: 429 }).driver.lookup('CO1'),
    ).rejects.toMatchObject({ code: 'PAYMENT_PROVIDER_UNREACHABLE', retriable: true });
    await expect(hyperpay({ answer: {}, status: 502 }).driver.lookup('CO1')).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_UNREACHABLE',
    });
    await expect(hyperpay({ answer: {}, status: 400 }).driver.lookup('CO1')).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });

  it('gives up after its time instead of holding the request', async () => {
    const fetchImpl = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) =>
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason as Error)),
        ),
    );
    const driver = new HyperPay({
      ...config,
      fetch: fetchImpl as unknown as typeof fetch,
      timeoutMs: 20,
    });
    await expect(driver.lookup('CO1')).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_UNREACHABLE',
      message: 'hyperpay: no answer in time',
    });
  });
});

describe('refunding through HyperPay', () => {
  const refund = {
    amount: 5_000,
    refundReference: 'refund-INV-1001-1',
    reference: { paymentId: 'pay-9', method: 'card' },
  };

  it('refunds the payment id and entity kept when it succeeded', async () => {
    const { driver, call, form } = hyperpay({
      answer: { id: 'rf-1', result: { code: '000.000.000' } },
    });
    await expect(driver.refund(refund)).resolves.toEqual({ id: 'rf-1', status: 'succeeded' });
    expect(call()[0]).toBe('https://eu-prod.oppwa.com/v1/payments/pay-9');
    expect(form().get('paymentType')).toBe('RF');
    expect(form().get('entityId')).toBe('ent-card');
    expect(form().get('amount')).toBe('50.00');
    expect(form().get('merchantTransactionId')).toBe('refund-INV-1001-1');
    expect(form().has('testMode')).toBe(false);
  });

  it('refunds a test-server payment in its own mode, in whole riyals', async () => {
    const { driver, form } = hyperpay({
      test: true,
      answer: { id: 'rf-1', result: { code: '000.200.000' } },
    });
    await expect(
      driver.refund({
        ...refund,
        amount: 5_050,
        reference: { paymentId: 'pay-9', method: 'mada' },
      }),
    ).resolves.toEqual({ id: 'rf-1', status: 'pending' });
    expect(form().get('testMode')).toBe('EXTERNAL');
    expect(form().get('entityId')).toBe('ent-mada');
    expect(form().get('amount')).toBe('50.00');
  });

  it('refuses without a payment id, and when HyperPay declines', async () => {
    const { driver, fetchImpl } = hyperpay();
    await expect(driver.refund({ ...refund, reference: { method: 'mada' } })).rejects.toMatchObject(
      {
        code: 'REFUND_FAILED',
      },
    );
    expect(fetchImpl).not.toHaveBeenCalled();
    await expect(
      hyperpay({ answer: { result: { code: '700.400.200' } }, status: 400 }).driver.refund(refund),
    ).rejects.toMatchObject({ code: 'REFUND_FAILED' });
  });

  it('never calls a refund with no answer safe to send again', async () => {
    await expect(hyperpay({ answer: {}, status: 504 }).driver.refund(refund)).rejects.toMatchObject(
      {
        code: 'REFUND_OUTCOME_UNKNOWN',
        retriable: false,
      },
    );
    await expect(hyperpay({ answer: {}, status: 200 }).driver.refund(refund)).rejects.toMatchObject(
      {
        code: 'REFUND_OUTCOME_UNKNOWN',
      },
    );
    const down = new HyperPay({
      ...config,
      fetch: vi.fn().mockRejectedValue(new TypeError('fetch failed')),
    });
    await expect(down.refund(refund)).rejects.toMatchObject({ code: 'REFUND_OUTCOME_UNKNOWN' });
    // Busy means nothing was done.
    await expect(hyperpay({ answer: {}, status: 429 }).driver.refund(refund)).rejects.toMatchObject(
      {
        code: 'PAYMENT_PROVIDER_UNREACHABLE',
        retriable: true,
      },
    );
  });
});

describe('a HyperPay webhook', () => {
  const key = randomBytes(32);
  const seal = (event: unknown, options: { wrap?: boolean; tagBytes?: number } = {}) => {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const body = Buffer.concat([
      cipher.update(JSON.stringify(event), 'utf8'),
      cipher.final(),
    ]).toString('hex');
    const tag = cipher.getAuthTag().subarray(0, options.tagBytes ?? 16);
    return {
      raw: Buffer.from(options.wrap ? JSON.stringify({ encryptedBody: body }) : body),
      headers: {
        'x-initialization-vector': iv.toString('hex'),
        'x-authentication-tag': tag.toString('hex'),
      },
    };
  };
  const payment = {
    type: 'PAYMENT',
    payload: {
      id: 'pay-9',
      ndc: 'CO1',
      paymentType: 'DB',
      paymentBrand: 'MADA',
      amount: '224.50',
      currency: 'SAR',
      result: { code: '000.000.000' },
    },
  };
  const receiver = (webhookKey?: string) => hyperpay({ webhookKey }).driver;

  it('opens only with your key, and names the checkout it is about', async () => {
    const sealed = seal(payment);
    expect(
      await receiver(key.toString('hex')).verifyWebhook(sealed.raw, sealed.headers),
    ).toMatchObject({
      eventId: 'pay-9:000.000.000',
      paymentId: 'CO1',
      outcome: 'succeeded',
      amount: 22_450,
      currency: 'SAR',
      reference: { paymentId: 'pay-9', method: 'mada' },
    });
    const wrapped = seal(payment, { wrap: true });
    expect(
      await receiver(key.toString('hex')).verifyWebhook(wrapped.raw.toString(), wrapped.headers),
    ).not.toBeNull();
  });

  it('reads headers in any case, as Node or a proxy may give them', async () => {
    const sealed = seal(payment);
    const headers = {
      'X-Initialization-Vector': [sealed.headers['x-initialization-vector']],
      'X-Authentication-Tag': sealed.headers['x-authentication-tag'],
    };
    expect((await receiver(key.toString('hex')).verifyWebhook(sealed.raw, headers))?.outcome).toBe(
      'succeeded',
    );
  });

  it('believes nothing without the key, under another key, tampered, or with a cut tag', async () => {
    const sealed = seal(payment);
    expect(await receiver().verifyWebhook(sealed.raw, sealed.headers)).toBeNull();
    expect(
      await receiver(randomBytes(32).toString('hex')).verifyWebhook(sealed.raw, sealed.headers),
    ).toBeNull();
    const tampered = Buffer.from(
      sealed.raw.toString().replace(/^./, (c) => (c === '0' ? '1' : '0')),
    );
    expect(await receiver(key.toString('hex')).verifyWebhook(tampered, sealed.headers)).toBeNull();
    const short = seal(payment, { tagBytes: 4 });
    expect(await receiver(key.toString('hex')).verifyWebhook(short.raw, short.headers)).toBeNull();
    expect(await receiver(key.toString('hex')).verifyWebhook(sealed.raw, {})).toBeNull();
    expect(await receiver(key.toString('hex')).verifyWebhook('not hex', sealed.headers)).toBeNull();
  });

  it('believes nothing that opens to something other than an event', async () => {
    const sealed = seal(['not', 'an', 'event']);
    expect(
      await receiver(key.toString('hex')).verifyWebhook(sealed.raw, sealed.headers),
    ).toBeNull();
  });

  it('acknowledges a refund or a test ping without acting on it', async () => {
    const sealed = seal({ type: 'PAYMENT', payload: { ...payment.payload, paymentType: 'RF' } });
    expect(
      await receiver(key.toString('hex')).verifyWebhook(sealed.raw, sealed.headers),
    ).toMatchObject({
      eventId: 'PAYMENT:pay-9',
      outcome: 'ignored',
    });
    const ping = seal({ type: 'TEST' });
    expect(await receiver(key.toString('hex')).verifyWebhook(ping.raw, ping.headers)).toMatchObject(
      {
        eventId: 'TEST:',
        outcome: 'ignored',
      },
    );
  });
});
