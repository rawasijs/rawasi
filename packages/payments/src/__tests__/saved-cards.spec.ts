import { describe, expect, it } from 'vitest';
import { Aps } from '../aps';
import { fullYear, lastFour, savedCardIds } from '../http';
import { HyperPay } from '../hyperpay';
import { Moyasar } from '../moyasar';
import { PayTabs } from '../paytabs';
import { Tabby } from '../tabby';
import { Tap } from '../tap';
import { chargesSavedCards, type CreatePaymentInput, type SavedCard } from '../types';
import { fakeFetch, unreachable } from './fake-fetch';

/** Keeping a card with a payer's payment, then charging it without them, against stand-ins. */

const payer = {
  givenName: 'Noura',
  surname: 'Alqahtani',
  email: 'noura@example.com',
  phone: '0551234567',
};
const input: CreatePaymentInput = {
  amount: 9_900,
  orderReference: 'SUB-1',
  returnUrl: 'https://app.example/billing/done',
  customer: payer,
  saveCard: true,
};
const renewal = {
  amount: 9_900,
  chargeReference: 'INV-2027-000042-1',
  description: 'Basic plan, February',
  returnUrl: 'https://app.example/billing/done',
  customer: payer,
};

describe('kept card helpers', () => {
  it('reads the last four digits and a four-digit year', () => {
    expect(lastFour('4111 11## #### 1111')).toBe('1111');
    expect(lastFour('XXXX-XXXX-XXXX-4242')).toBe('4242');
    expect(lastFour('12')).toBeUndefined();
    expect(fullYear('27')).toBe(2027);
    expect(fullYear(2030)).toBe(2030);
    expect(fullYear('x')).toBeUndefined();
  });

  it('takes a card only from its own provider, with every id it needs', () => {
    const card: SavedCard = {
      provider: 'tap',
      reference: { customerId: 'cus_1', cardId: 'card_1' },
    };
    expect(savedCardIds('tap', card, ['customerId', 'cardId'])).toEqual({
      customerId: 'cus_1',
      cardId: 'card_1',
    });
    expect(() => savedCardIds('moyasar', card, ['token'])).toThrow('kept with tap');
    expect(() => savedCardIds('tap', card, ['agreementId'])).toThrow('agreementId');
  });

  it('tells the providers that charge kept cards', () => {
    expect(chargesSavedCards(new Moyasar({ secretKey: 'sk' }))).toBe(true);
    expect(chargesSavedCards(new Tap({ secretKey: 'sk' }))).toBe(true);
    expect(chargesSavedCards(new PayTabs({ profileId: 1, serverKey: 'k' }))).toBe(true);
    expect(chargesSavedCards(new HyperPay({ accessToken: 't', entities: {} }))).toBe(false);
    expect(new Moyasar({ secretKey: 'sk' }).keepsCardOnPaymentPage).toBe(false);
    expect(new Tap({ secretKey: 'sk' }).keepsCardOnPaymentPage).toBe(true);
    expect(new PayTabs({ profileId: 1, serverKey: 'k' }).keepsCardOnPaymentPage).toBe(true);
  });

  it('is refused by the providers that keep none, rather than ignored', async () => {
    await expect(
      new HyperPay({ accessToken: 't', entities: { mada: 'e' } }).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
    });
    await expect(
      new Tabby({ secretKey: 'sk', merchantCode: 'm' }).createPayment(input),
    ).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
    });
    await expect(
      new Aps({
        accessCode: 'a',
        merchantIdentifier: 'm',
        requestPhrase: 'r',
        responsePhrase: 's',
        test: true,
      }).createPayment(input),
    ).rejects.toMatchObject({ code: 'PAYMENT_NOT_CONFIGURED' });
  });
});

describe('Moyasar kept cards', () => {
  const moyasar = (f: ReturnType<typeof fakeFetch>) =>
    new Moyasar({ secretKey: 'sk_test_1', fetch: f.fetch });
  const card: SavedCard = { provider: 'moyasar', reference: { token: 'token_abc' } };

  it('keeps cards from its form, not from a hosted checkout', async () => {
    await expect(moyasar(fakeFetch()).createPayment(input)).rejects.toMatchObject({
      code: 'PAYMENT_NOT_CONFIGURED',
      reason: expect.stringContaining('savedCard()') as unknown,
    });
  });

  it('checks the form’s token with Moyasar before it is kept', async () => {
    const f = fakeFetch({
      body: {
        id: 'token_abc',
        status: 'active',
        brand: 'mada',
        last_four: '1111',
        month: '09',
        year: '2027',
      },
    });
    expect(await moyasar(f).savedCard(' token_abc ')).toEqual({
      provider: 'moyasar',
      reference: { token: 'token_abc' },
      brand: 'MADA',
      last4: '1111',
      expiryMonth: 9,
      expiryYear: 2027,
    });
    expect(f.calls[0]?.url).toBe('https://api.moyasar.com/v1/tokens/token_abc');
  });

  it('refuses a token the payer has not verified', async () => {
    await expect(
      moyasar(fakeFetch({ body: { id: 'token_abc', status: 'initiated' } })).savedCard('token_abc'),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DECLINED',
      reason: expect.stringContaining('initiated') as unknown,
    });
    await expect(
      moyasar(fakeFetch({ status: 404, body: { message: 'not found' } })).savedCard('t'),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });

  it('charges the token with an id made from the charge reference', async () => {
    const f = fakeFetch({
      status: 201,
      body: { id: 'x', status: 'paid', amount: 9_900, currency: 'SAR', source: { type: 'token' } },
    });
    const event = await moyasar(f).chargeSavedCard({ ...renewal, card });
    const body = f.json();
    expect(f.calls[0]?.url).toBe('https://api.moyasar.com/v1/payments');
    expect(body).toMatchObject({
      amount: 9_900,
      currency: 'SAR',
      description: 'Basic plan, February',
      callback_url: renewal.returnUrl,
      source: { type: 'token', token: 'token_abc' },
      metadata: { order_reference: 'INV-2027-000042-1' },
    });
    expect(body.given_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(event).toMatchObject({ outcome: 'succeeded', amount: 9_900, paymentId: body.given_id });
    expect(event.savedCard).toBeUndefined();
    // The same reference gives the same id, so Moyasar takes the charge once.
    const again = fakeFetch({ status: 201, body: { id: 'x', status: 'paid' } });
    await moyasar(again).chargeSavedCard({ ...renewal, card });
    expect(again.json().given_id).toBe(body.given_id);
  });

  it('reads a declined charge, and a charge Moyasar already had', async () => {
    const declined = fakeFetch({ status: 201, body: { id: 'x', status: 'failed', amount: 9_900 } });
    expect((await moyasar(declined).chargeSavedCard({ ...renewal, card })).outcome).toBe('failed');
    const repeat = fakeFetch(
      { status: 400, body: { type: 'invalid_request_error', message: 'id taken' } },
      { body: { id: 'x', status: 'paid', amount: 9_900 } },
    );
    expect((await moyasar(repeat).chargeSavedCard({ ...renewal, card })).outcome).toBe('succeeded');
    const refused = fakeFetch(
      { status: 400, body: { message: 'token inactive' } },
      { status: 404, body: {} },
    );
    await expect(moyasar(refused).chargeSavedCard({ ...renewal, card })).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
    await expect(
      moyasar(fakeFetch(unreachable())).chargeSavedCard({ ...renewal, card }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_UNREACHABLE',
      retriable: true,
    });
  });

  it('looks a charge up by its payment id, and needs a return URL and its own card', async () => {
    const f = fakeFetch({ body: { id: 'pay-9', status: 'paid', amount: 9_900 } });
    expect((await moyasar(f).lookup('pay-9', { paymentId: 'pay-9' })).outcome).toBe('succeeded');
    await expect(
      moyasar(fakeFetch()).chargeSavedCard({ ...renewal, card, returnUrl: undefined }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
    });
    await expect(
      moyasar(fakeFetch()).chargeSavedCard({
        ...renewal,
        card: { provider: 'tap', reference: {} },
      }),
    ).rejects.toMatchObject({ code: 'PAYMENT_DETAILS_MISSING' });
  });

  it('reads the card a form payment kept', async () => {
    const f = fakeFetch({
      body: {
        id: 'pay-1',
        status: 'paid',
        amount: 9_900,
        source: {
          type: 'creditcard',
          company: 'visa',
          number: 'XXXX-XXXX-XXXX-1111',
          token: 'token_new',
        },
      },
    });
    const event = await moyasar(f).lookup('pay-1', { paymentId: 'pay-1' });
    expect(event.savedCard).toEqual({
      provider: 'moyasar',
      reference: { token: 'token_new' },
      brand: 'VISA',
      last4: '1111',
    });
  });

  it('deletes the token, and takes one already gone as deleted', async () => {
    const f = fakeFetch({ status: 204 });
    await moyasar(f).deleteSavedCard(card);
    expect(f.calls[0]).toMatchObject({
      url: 'https://api.moyasar.com/v1/tokens/token_abc',
      method: 'DELETE',
    });
    await expect(
      moyasar(fakeFetch({ status: 404, body: {} })).deleteSavedCard(card),
    ).resolves.toBeUndefined();
    await expect(
      moyasar(fakeFetch({ status: 400, body: { message: 'no' } })).deleteSavedCard(card),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });
});

describe('Tap kept cards', () => {
  const tap = (f: ReturnType<typeof fakeFetch>) =>
    new Tap({ secretKey: 'sk_test_1', fetch: f.fetch });
  const card: SavedCard = {
    provider: 'tap',
    reference: { customerId: 'cus_1', cardId: 'card_1', agreementId: 'payment_agreement_1' },
  };
  const charge = (over: Record<string, unknown> = {}) => ({
    id: 'chg_1',
    object: 'charge',
    status: 'CAPTURED',
    amount: 99,
    currency: 'SAR',
    customer_initiated: true,
    customer: { id: 'cus_1' },
    card: { brand: 'VISA', last_four: '4242' },
    payment_agreement: {
      id: 'payment_agreement_1',
      contract: { id: 'card_1', type: 'UNSCHEDULED' },
    },
    ...over,
  });

  it('asks Tap to keep the card, for a payer with a mobile', async () => {
    const f = fakeFetch({
      body: { id: 'chg_1', status: 'INITIATED', transaction: { url: 'https://tap.example/p' } },
    });
    await tap(f).createPayment(input);
    expect(f.json()).toMatchObject({
      save_card: true,
      customer_initiated: true,
      threeDSecure: true,
    });
    await expect(
      tap(fakeFetch()).createPayment({
        ...input,
        customer: { givenName: 'Noura', email: 'n@example.com' },
      }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
      reason: expect.stringContaining('mobile') as unknown,
    });
  });

  it('reads the kept card from the paid charge’s payment agreement', async () => {
    const event = await tap(fakeFetch({ body: charge() })).lookup('chg_1');
    expect(event.savedCard).toEqual({ ...card, brand: 'VISA', last4: '4242' });
    const unpaid = await tap(fakeFetch({ body: charge({ status: 'DECLINED' }) })).lookup('chg_1');
    expect(unpaid.savedCard).toBeUndefined();
    const renewed = await tap(fakeFetch({ body: charge({ customer_initiated: false }) })).lookup(
      'chg_1',
    );
    expect(renewed.savedCard).toBeUndefined();
  });

  it('charges a fresh token under the agreement, merchant-initiated, once per reference', async () => {
    const f = fakeFetch(
      { body: { id: 'tok_1', status: 'ACTIVE' } },
      { body: charge({ customer_initiated: false }) },
    );
    const event = await tap(f).chargeSavedCard({ ...renewal, card });
    expect(f.calls[0]?.url).toBe('https://api.tap.company/v2/tokens');
    expect(f.json(0)).toEqual({ saved_card: { card_id: 'card_1', customer_id: 'cus_1' } });
    expect(f.calls[1]?.url).toBe('https://api.tap.company/v2/charges');
    expect(f.json(1)).toMatchObject({
      amount: 99,
      currency: 'SAR',
      customer_initiated: false,
      threeDSecure: false,
      save_card: false,
      payment_agreement: { id: 'payment_agreement_1' },
      reference: { transaction: renewal.chargeReference, idempotent: renewal.chargeReference },
      customer: { id: 'cus_1', first_name: 'Noura', email: 'noura@example.com' },
      source: { id: 'tok_1' },
      redirect: { url: renewal.returnUrl },
    });
    expect(event).toMatchObject({
      outcome: 'succeeded',
      amount: 9_900,
      reference: { chargeId: 'chg_1' },
    });
  });

  it('reads a declined renewal, and refuses without a token or the payer', async () => {
    const declined = fakeFetch(
      { body: { id: 'tok_1' } },
      { body: charge({ status: 'DECLINED', customer_initiated: false }) },
    );
    expect((await tap(declined).chargeSavedCard({ ...renewal, card })).outcome).toBe('failed');
    await expect(
      tap(
        fakeFetch({
          status: 400,
          body: { errors: [{ code: '1100', description: 'Invalid card' }] },
        }),
      ).chargeSavedCard({
        ...renewal,
        card,
      }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
      reason: expect.stringContaining('token') as unknown,
    });
    await expect(
      tap(fakeFetch()).chargeSavedCard({ ...renewal, card, customer: undefined }),
    ).rejects.toMatchObject({
      code: 'PAYMENT_DETAILS_MISSING',
    });
    await expect(
      tap(fakeFetch()).chargeSavedCard({
        ...renewal,
        card: { provider: 'tap', reference: { customerId: 'c' } },
      }),
    ).rejects.toMatchObject({ code: 'PAYMENT_DETAILS_MISSING' });
  });

  it('deletes the card at Tap', async () => {
    const f = fakeFetch({ body: { deleted: true, id: 'card_1' } });
    await tap(f).deleteSavedCard(card);
    expect(f.calls[0]).toMatchObject({
      url: 'https://api.tap.company/v2/card/cus_1/card_1',
      method: 'DELETE',
    });
    await expect(
      tap(fakeFetch({ status: 404, body: {} })).deleteSavedCard(card),
    ).resolves.toBeUndefined();
  });
});

describe('PayTabs kept cards', () => {
  const payTabs = (f: ReturnType<typeof fakeFetch>) =>
    new PayTabs({ profileId: 987654, serverKey: 'SK-1', fetch: f.fetch });
  const card: SavedCard = { provider: 'paytabs', reference: { token: 'TOK123', tranRef: 'TST1' } };
  const paid = (over: Record<string, unknown> = {}) => ({
    tran_ref: 'TST1',
    tran_type: 'Sale',
    tran_class: 'ECom',
    cart_currency: 'SAR',
    tran_currency: 'SAR',
    tran_total: '99.00',
    token: 'TOK123',
    payment_result: { response_status: 'A' },
    payment_info: {
      card_scheme: 'Visa',
      payment_description: '4111 11## #### 1111',
      expiryMonth: 12,
      expiryYear: 2030,
    },
    ...over,
  });

  it('asks PayTabs to tokenise the card', async () => {
    const f = fakeFetch({
      body: { tran_ref: 'TST1', redirect_url: 'https://secure.paytabs.sa/p' },
    });
    await payTabs(f).createPayment(input);
    expect(f.json()).toMatchObject({ tran_class: 'ecom', tokenise: 2 });
  });

  it('reads the token from the paid payment', async () => {
    const event = await payTabs(fakeFetch({ body: paid() })).lookup('TST1');
    expect(event.savedCard).toEqual({
      provider: 'paytabs',
      reference: { token: 'TOK123', tranRef: 'TST1' },
      brand: 'VISA',
      last4: '1111',
      expiryMonth: 12,
      expiryYear: 2030,
    });
    const declined = await payTabs(
      fakeFetch({ body: paid({ payment_result: { response_status: 'D' } }) }),
    ).lookup('TST1');
    expect(declined.savedCard).toBeUndefined();
  });

  it('charges the token as a recurring transaction', async () => {
    const f = fakeFetch({
      body: paid({ tran_ref: 'TST2', tran_class: 'Recurring', previous_tran_ref: 'TST1' }),
    });
    const event = await payTabs(f).chargeSavedCard({ ...renewal, card });
    expect(f.calls[0]?.url).toBe('https://secure.paytabs.sa/payment/request');
    expect(f.json()).toEqual({
      profile_id: 987654,
      tran_type: 'sale',
      tran_class: 'recurring',
      cart_id: renewal.chargeReference,
      cart_description: renewal.description,
      cart_currency: 'SAR',
      cart_amount: '99.00',
      token: 'TOK123',
    });
    expect(event).toMatchObject({
      outcome: 'succeeded',
      amount: 9_900,
      reference: { tranRef: 'TST2' },
    });
    expect(event.savedCard).toBeUndefined();
  });

  it('says when a charge may have been taken, and when it was refused', async () => {
    await expect(
      payTabs(fakeFetch(unreachable())).chargeSavedCard({ ...renewal, card }),
    ).rejects.toMatchObject({
      code: 'CHARGE_OUTCOME_UNKNOWN',
      retriable: false,
    });
    await expect(
      payTabs(fakeFetch({ body: null })).chargeSavedCard({ ...renewal, card }),
    ).rejects.toMatchObject({
      code: 'CHARGE_OUTCOME_UNKNOWN',
    });
    await expect(
      payTabs(
        fakeFetch({ body: { code: 206, message: 'Recurring is not enabled' } }),
      ).chargeSavedCard({ ...renewal, card }),
    ).rejects.toMatchObject({ code: 'PAYMENT_PROVIDER_ERROR' });
  });

  it('deletes the token', async () => {
    const f = fakeFetch({ body: { code: 0, message: 'success' } });
    await payTabs(f).deleteSavedCard(card);
    expect(f.calls[0]?.url).toBe('https://secure.paytabs.sa/payment/token/delete');
    expect(f.json()).toEqual({ profile_id: 987654, token: 'TOK123' });
    await expect(
      payTabs(fakeFetch({ body: { code: 2, message: 'Token not found' } })).deleteSavedCard(card),
    ).rejects.toMatchObject({
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });
});
