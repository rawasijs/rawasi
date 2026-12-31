import { describe, expect, it } from 'vitest';
import type { Env } from '../../../config/env';
import { cardPage, cardPagePolicy } from '../card-page';
import { dayAt, isExpired, namesOf, newReference, newToken, TOKEN } from '../common/link';
import {
  needsOf,
  problemsOf,
  providerHints,
  providerWith,
  triedWith,
  waysOf,
} from '../common/providers';
import type { RefundRow } from '../interfaces/payment-links.repository.interface';
import { leftOf } from '../payment-refunds.service';
import { TestGateway } from '../test-gateway';
import { cardPageUrl, payUrl, webhookUrl } from '../urls';

const env = (more: Partial<Env> = {}) =>
  ({ APP_URL: 'https://example.com/admin/', NODE_ENV: 'test', ...more }) as Env;

describe('a payment link', () => {
  it('ends with what nobody guesses, and has a number people read out', () => {
    const tokens = new Set(Array.from({ length: 200 }, newToken));
    expect(tokens.size).toBe(200);
    for (const token of tokens) expect(token).toMatch(TOKEN);
    expect(newReference()).toMatch(/^PL-[2-9A-HJ-NP-Z]{7}$/);
  });

  it('may be paid the whole of its last day in Riyadh', () => {
    const link = { status: 'pending', payBy: dayAt('2027-01-15') };
    expect(isExpired(link, new Date('2027-01-15T20:59:00Z'))).toBe(false);
    expect(isExpired(link, new Date('2027-01-15T21:00:00Z'))).toBe(true);
    expect(isExpired({ ...link, status: 'paid' }, new Date('2028-01-01T00:00:00Z'))).toBe(false);
    expect(isExpired({ ...link, payBy: null }, new Date('2028-01-01T00:00:00Z'))).toBe(false);
  });

  it('gives the gateway its payer’s name in two', () => {
    expect(namesOf(' سارة  محمد العتيبي ')).toEqual({ givenName: 'سارة', surname: 'محمد العتيبي' });
    expect(namesOf('سارة')).toEqual({ givenName: 'سارة', surname: 'سارة' });
  });

  it('opens in the web app wherever it is served, its webhook on the API', () => {
    expect(payUrl(env(), 'abc')).toBe('https://example.com/admin/pay/abc');
    expect(webhookUrl(env(), 's1')).toBe('https://example.com/api/v1/payment-links/webhook/s1');
    expect(webhookUrl(env({ API_URL: 'https://api.example.com/' }), 's1')).toBe(
      'https://api.example.com/api/v1/payment-links/webhook/s1',
    );
  });

  it('holds what may have been given back, until it is known that it was not', () => {
    const refund = (amount: number, status: RefundRow['status']) =>
      ({ amount, status }) as RefundRow;
    expect(
      leftOf({ amount: 1_000 }, [
        ...[refund(100, 'done'), refund(100, 'unknown'), refund(100, 'waiting')],
        ...[refund(100, 'failed'), refund(100, 'refused')],
      ]),
    ).toBe(700);
  });
});

describe('its gateways', () => {
  it('are asked for what each needs', () => {
    expect(problemsOf('moyasar', {}).map((p) => p.field)).toEqual(['secretKey']);
    expect(problemsOf('paytabs', { profileId: 'x1', serverKey: 'k' })).toHaveLength(1);
    expect(problemsOf('tap', { secretKey: 'a\nb' })).toHaveLength(1);
    expect(problemsOf('test', {})).toEqual([]);
    const test = new TestGateway(env());
    expect(providerWith('paytabs', { profileId: '1', serverKey: 'k' }, test).provider).toBe(
      'paytabs',
    );
    expect(providerWith('test', {}, test)).toBe(test);
  });

  it('open the ways each is paid by, and say what those need of the payer', () => {
    const entity = '8a8294174b7ecb28014b9699220015ca';
    const hyperpay = { accessToken: 'k', mode: 'test', cardEntity: entity };
    expect(problemsOf('hyperpay', { accessToken: 'k', mode: 'test' }).map((p) => p.field)).toEqual([
      'madaEntity',
    ]);
    expect(problemsOf('hyperpay', { ...hyperpay, mode: 'other' }).map((p) => p.field)).toEqual([
      'mode',
    ]);
    expect(problemsOf('hyperpay', hyperpay)).toEqual([]);
    expect(waysOf('hyperpay', hyperpay)).toEqual(['card']);
    expect(waysOf('hyperpay', { ...hyperpay, madaEntity: entity })).toEqual(['mada', 'card']);
    expect(triedWith('hyperpay', hyperpay)).toEqual([{ method: 'card' }]);
    expect(triedWith('tap', {})).toEqual([undefined]);
    expect([waysOf('tap', {}), waysOf('tabby', {}), waysOf('tamara', {})]).toEqual([
      ...[['online'], ['tabby'], ['tamara']],
    ]);
    expect(needsOf('online')).toEqual([]);
    expect(needsOf('tamara')).toEqual(['phone']);
    expect(needsOf('tabby')).toContain('postcode');
    const test = new TestGateway(env());
    for (const name of ['hyperpay', 'tabby', 'tamara'] as const)
      expect(providerWith(name, {}, test).provider).toBe(name);
  });

  it('say which keys are for trying, and which will not be heard', () => {
    expect(providerHints('tabby', { secretKey: 'sk_test_1' })).toEqual({
      ...{ testKeys: true, unheard: true },
    });
    expect(providerHints('tamara', { mode: 'live', notificationToken: 'n' })).toEqual({
      ...{ testKeys: false, unheard: false },
    });
    expect(providerHints('hyperpay', { mode: 'test' }).testKeys).toBe(true);
    expect(providerHints('moyasar', { secretKey: 'sk_live_1' }).unheard).toBe(true);
    expect(providerHints('test', {}).testKeys).toBe(true);
  });

  it('that has no page of its own is given one: its form alone, and nothing written in it', () => {
    const form = {
      scriptUrl: 'https://eu-test.oppwa.com/v1/paymentWidgets.js?checkoutId=1&x=2',
      ...{ integrity: 'sha384-abc', brands: 'MADA', amount: 150_000 },
      returnUrl: 'https://example.com/pay/x?back=1',
      ...{ description: '<script>alert(1)</script>', seller: 'شركة "الأفق"' },
    };
    const page = cardPage(form, 'n0nce');
    expect(page).not.toContain('<script>alert');
    expect(page).toContain('checkoutId=1&amp;x=2');
    expect(page).toContain('integrity="sha384-abc"');
    expect(page).toContain('data-brands="MADA"');
    expect(cardPage({ ...form, integrity: null }, 'n')).not.toContain('integrity=');
    const policy = cardPagePolicy(form, 'n0nce');
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("script-src 'nonce-n0nce' https://eu-test.oppwa.com;");
    expect(cardPageUrl(env(), 'tok', 'a1')).toBe(
      'https://example.com/api/v1/payment-links/pay/tok/card/a1',
    );
  });

  it('pretends to be paid only as its page is pressed, and never in production', async () => {
    const test = new TestGateway(env());
    const { id, redirectUrl } = await test.createPayment({
      ...{ amount: 500, orderReference: 'PL-1', returnUrl: 'https://example.com/pay/x?back=1' },
    });
    expect(redirectUrl).toBe(`https://example.com/api/v1/payment-links/test-gateway/${id}`);
    expect((await test.lookup(id)).outcome).toBe('pending');
    expect(test.decide(id, 'succeeded')).toBe('https://example.com/pay/x?back=1');
    // What was decided stays.
    test.decide(id, 'failed');
    expect(await test.lookup(id)).toMatchObject({ outcome: 'succeeded', amount: 500 });
    expect((await test.lookup('unknown')).outcome).toBe('failed');
    const live = new TestGateway(env({ NODE_ENV: 'production' }));
    const made = await live.createPayment({ amount: 1, orderReference: 'x' });
    expect(live.find(made.id)).toBeUndefined();
    expect(live.decide(made.id, 'succeeded')).toBeNull();
  });
});
