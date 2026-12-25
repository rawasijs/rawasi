import { verifySignature } from '@rawasi/webhooks';
import { describe, expect, it, vi } from 'vitest';
import {
  CONVERSION_PROVIDERS,
  mayTell,
  NEEDS_TEST_CODE,
  PROVIDERS,
  sendConversion,
  SIGNATURE_HEADER,
  type Conversion,
  type ConversionSettings,
} from '../server';
import { phoneDigits, sha256 } from '../server/conversion';

const settings: ConversionSettings = {
  id: '123456',
  secret: 's&cret',
  testCode: 'TEST1',
  test: false,
  now: new Date('2026-12-22T04:00:05.000Z'),
};
const lead: Conversion = {
  event: 'lead',
  entityId: 'id-1',
  reference: 'M-7K2M9Q',
  happenedAt: new Date('2026-12-22T04:00:00.000Z'),
  value: null,
  name: 'نورة',
  phone: '0551234567',
  email: ' Noura@Example.com',
  url: 'https://example.sa/offer',
  source: {
    channel: 'meta',
    utmSource: 'instagram',
    utmMedium: null,
    utmCampaign: 'summer',
    utmTerm: null,
    utmContent: null,
    referrer: null,
    landingPath: '/offer',
  },
  signals: { fbclid: 'CLICK', ttclid: 'T', scClickId: 'S', gaClientId: '1.2', ip: '203.0.113.7' },
  details: { service: 'كشف' },
};
const paid: Conversion = { ...lead, event: 'purchase', reference: 'PY-1', value: 14950 };
type Json = Record<string, unknown>;
const bodyOf = (r: { body: string }) => JSON.parse(r.body) as { data: [Json] } & Json;

describe('what each platform is sent', () => {
  it('writes a phone with its country, or not at all', () => {
    expect(['0551234567', '+966551234567', '00966 55 123 4567'].map(phoneDigits)).toEqual(
      Array(3).fill('966551234567'),
    );
    expect(phoneDigits('+44 7911 123456')).toBe('447911123456');
    // Another country's number without its code could be anyone's.
    expect(phoneDigits('07911 123456')).toBeNull();
    expect(phoneDigits(null)).toBeNull();
  });

  it('Meta: hashed, the click written as its cookie, the token outside the address', () => {
    const request = PROVIDERS.meta.request(lead, settings);
    expect(request.url).toBe('https://graph.facebook.com/v27.0/123456/events');
    const body = bodyOf(request);
    expect(body).toMatchObject({ access_token: 's&cret' });
    expect(body).not.toHaveProperty('test_event_code');
    expect(body.data[0]).toEqual({
      event_name: 'Lead',
      event_time: 1_797_912_000,
      event_id: 'M-7K2M9Q',
      event_source_url: 'https://example.sa/offer',
      action_source: 'website',
      user_data: {
        em: [sha256('noura@example.com')],
        ph: [sha256('966551234567')],
        fbc: 'fb.1.1797912000000.CLICK',
        client_ip_address: '203.0.113.7',
      },
    });
    expect(bodyOf(PROVIDERS.meta.request(paid, settings)).data[0]).toMatchObject({
      event_name: 'Purchase',
      custom_data: { currency: 'SAR', value: 149.5 },
    });
    expect(bodyOf(PROVIDERS.meta.request(lead, { ...settings, test: true }))).toMatchObject({
      test_event_code: 'TEST1',
    });
  });

  it('TikTok: the phone hashed with its plus, the token in its header', () => {
    const request = PROVIDERS.tiktok.request(lead, settings);
    expect(request.headers).toMatchObject({ 'access-token': 's&cret' });
    expect(bodyOf(request)).toMatchObject({
      event_source: 'web',
      event_source_id: '123456',
      data: [{ event: 'Lead', user: { phone: sha256('+966551234567'), ttclid: 'T' } }],
    });
  });

  it('Snapchat: its own events, a try only checked', () => {
    const request = PROVIDERS.snapchat.request(paid, settings);
    expect(request.url).toBe('https://tr.snapchat.com/v3/123456/events?access_token=s%26cret');
    expect(bodyOf(request).data[0]).toMatchObject({
      event_name: 'PURCHASE',
      user_data: { sc_click_id: 'S' },
      custom_data: { currency: 'SAR', value: 149.5, order_id: 'PY-1' },
    });
    expect(PROVIDERS.snapchat.request(lead, { ...settings, test: true }).url).toContain(
      '/events/validate?',
    );
  });

  it('Analytics: payments only', () => {
    expect(PROVIDERS.ga4.events).toEqual(['purchase']);
    expect(bodyOf(PROVIDERS.ga4.request({ ...paid, currency: 'USD' }, settings))).toMatchObject({
      client_id: '1.2',
      events: [
        { name: 'purchase', params: { transaction_id: 'PY-1', currency: 'USD', value: 149.5 } },
      ],
    });
  });

  it('the webhook: the record itself, signed, without the platforms’ ids', () => {
    const url = 'https://hooks.example.com/1';
    const request = PROVIDERS.webhook.request(lead, { ...settings, id: url });
    expect(request.url).toBe(url);
    const at = Math.floor(settings.now.getTime() / 1000);
    const signature = request.headers[SIGNATURE_HEADER];
    expect(verifySignature(signature, request.body, 's&cret', at)).toBe(true);
    expect(JSON.parse(request.body)).toMatchObject({
      event: 'lead',
      name: 'نورة',
      phone: '0551234567',
      channel: 'meta',
      utmCampaign: 'summer',
      details: { service: 'كشف' },
    });
    expect(request.body).not.toContain('CLICK');
    const unsigned = PROVIDERS.webhook.request(lead, { ...settings, id: url, secret: '' });
    expect(unsigned.headers).not.toHaveProperty(SIGNATURE_HEADER);
  });
});

describe('what each answers', () => {
  const said = (body: object, status = 200) => ({ status, body: JSON.stringify(body) });

  it('is read even when what was refused comes back as a 200', () => {
    expect(PROVIDERS.meta.problem(said({ events_received: 1 }))).toBeNull();
    expect(PROVIDERS.meta.problem(said({ error: { message: 'Invalid token' } }, 400))).toBe(
      '400: Invalid token',
    );
    expect(PROVIDERS.tiktok.problem(said({ code: 0, message: 'OK' }))).toBeNull();
    expect(PROVIDERS.tiktok.problem(said({ code: 40001, message: 'No permission' }))).toBe(
      '200: No permission',
    );
    expect(PROVIDERS.tiktok.problem({ status: 200, body: '<html>' })).toBe('200: <html>');
    const long = 'x'.repeat(494);
    expect(PROVIDERS.tiktok.problem({ status: 400, body: `${long}😀` })).toBe(`400: ${long}`);
    expect(PROVIDERS.snapchat.problem(said({ status: 'VALID' }))).toBeNull();
    expect(PROVIDERS.snapchat.problem(said({ status: 'INVALID', reason: 'No pixel' }))).toBe(
      '200: No pixel',
    );
    expect(PROVIDERS.ga4.problem({ status: 204, body: '' })).toBeNull();
    expect(PROVIDERS.ga4.problem(said({ validationMessages: [{ description: 'Bad' }] }))).toBe(
      '200: Bad',
    );
    expect(PROVIDERS.webhook.problem({ status: 302, body: '' })).toBe('302: ');
  });

  it('says whether to try again', async () => {
    const send = (http: () => Promise<{ status: number; body: string }>) =>
      sendConversion('meta', lead, settings, { http });
    expect(await send(() => Promise.resolve(said({ events_received: 1 })))).toEqual({ sent: true });
    expect(await send(() => Promise.resolve(said({}, 400)))).toMatchObject({ again: false });
    for (const status of [408, 429, 500, 503])
      expect(await send(() => Promise.resolve(said({}, status)))).toMatchObject({ again: true });
    expect(await send(() => Promise.reject(new TypeError('fetch failed')))).toEqual({
      sent: false,
      again: true,
      problem: 'no_answer',
    });
    const late = Object.assign(new Error('late'), { name: 'TimeoutError' });
    expect(await send(() => Promise.reject(late))).toMatchObject({ problem: 'timeout' });
  });
});

describe('a webhook’s address', () => {
  it('is checked again right before it is called', async () => {
    const http = vi.fn(() => Promise.resolve({ status: 200, body: '' }));
    const send = (address: string) =>
      sendConversion(
        'webhook',
        lead,
        { ...settings, id: 'https://hooks.example.com/1' },
        { http, resolve: () => Promise.resolve([address]) },
      );
    expect(await send('10.0.0.5')).toEqual({
      sent: false,
      again: false,
      problem: 'url_not_allowed: private',
    });
    expect(http).not.toHaveBeenCalled();
    expect(await send('93.184.216.34')).toEqual({ sent: true });
  });
});

describe('who may be told', () => {
  it('is an ad platform only of a visitor who may be measured', () => {
    const who = (c: Pick<Conversion, 'event' | 'signals'>) =>
      CONVERSION_PROVIDERS.filter((p) => mayTell(p, c));
    expect(who({ event: 'lead', signals: null })).toEqual(['webhook']);
    expect(who({ event: 'lead', signals: {} })).toEqual(['meta', 'tiktok', 'snapchat', 'webhook']);
    // Analytics only of a payment, by a visitor it knows.
    expect(who({ event: 'purchase', signals: { gaClientId: '1.2' } })).toContain('ga4');
    expect(who({ event: 'purchase', signals: {} })).not.toContain('ga4');
    expect(NEEDS_TEST_CODE).toEqual(['meta', 'tiktok']);
  });
});
