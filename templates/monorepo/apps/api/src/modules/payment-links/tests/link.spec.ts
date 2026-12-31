import { describe, expect, it } from 'vitest';
import type { Env } from '../../../config/env';
import { dayAt, isExpired, namesOf, newReference, newToken, TOKEN } from '../common/link';
import { problemsOf, providerWith } from '../common/providers';
import type { RefundRow } from '../interfaces/payment-links.repository.interface';
import { leftOf } from '../payment-refunds.service';
import { TestGateway } from '../test-gateway';
import { payUrl, webhookUrl } from '../urls';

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
