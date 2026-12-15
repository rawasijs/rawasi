import { describe, expect, it, vi } from 'vitest';
import { signPayload, verifySignature, webhookHeaderNames } from '../signature';
import { nextAttemptAt, shouldPause } from '../schedule';
import { sendWebhook } from '../sender';
import {
  deliveryBody,
  dispatchDelivery,
  pingDelivery,
  type Delivery,
  type WebhookStore,
} from '../dispatcher';

const publicResolve = () => Promise.resolve(['93.184.216.34']);

describe('signatures', () => {
  it('signs and verifies', () => {
    const header = signPayload('s3cret', '{"a":1}', 1_700_000_000);
    expect(header).toMatch(/^t=1700000000,v1=[0-9a-f]{64}$/);
    expect(verifySignature(header, '{"a":1}', 's3cret', 1_700_000_100)).toBe(true);
  });
  it('refuses a changed body, a wrong secret or an old timestamp', () => {
    const header = signPayload('s3cret', '{"a":1}', 1_700_000_000);
    expect(verifySignature(header, '{"a":2}', 's3cret', 1_700_000_000)).toBe(false);
    expect(verifySignature(header, '{"a":1}', 'other', 1_700_000_000)).toBe(false);
    expect(verifySignature(header, '{"a":1}', 's3cret', 1_700_001_000)).toBe(false);
    expect(verifySignature('garbage', '{"a":1}', 's3cret', 1_700_000_000)).toBe(false);
  });
  it('names headers under the project prefix', () => {
    expect(webhookHeaderNames('acme').signature).toBe('x-acme-signature');
  });
});

describe('schedule', () => {
  const now = new Date('2026-12-14T00:00:00Z');
  it('waits 1, 5, 30, 120, 720 minutes, then gives up', () => {
    expect(nextAttemptAt(1, now)?.toISOString()).toBe('2026-12-14T00:01:00.000Z');
    expect(nextAttemptAt(5, now)?.toISOString()).toBe('2026-12-14T12:00:00.000Z');
    expect(nextAttemptAt(6, now)).toBeNull();
  });
  it('pauses after 20 failures in a row', () => {
    expect(shouldPause(19)).toBe(false);
    expect(shouldPause(20)).toBe(true);
  });
});

describe('sendWebhook', () => {
  const input = { url: 'https://hooks.example.com/in', body: '{}', headers: { 'x-a': '1' } };

  it('delivers on 2xx without following redirects', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const r = await sendWebhook(input, { fetch: fetchMock, resolve: publicResolve });
    expect(r).toMatchObject({ ok: true, status: 204 });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', redirect: 'manual' });
  });
  it('counts a redirect and a 5xx as failures', async () => {
    const redirect = vi.fn().mockResolvedValue(new Response(null, { status: 302 }));
    expect((await sendWebhook(input, { fetch: redirect, resolve: publicResolve })).error).toBe(
      'redirect',
    );
    const boom = vi.fn().mockResolvedValue(new Response('no', { status: 503 }));
    expect((await sendWebhook(input, { fetch: boom, resolve: publicResolve })).error).toBe(
      'http_503',
    );
  });
  it('refuses a private address without calling it', async () => {
    const fetchMock = vi.fn();
    const r = await sendWebhook(input, {
      fetch: fetchMock,
      resolve: () => Promise.resolve(['10.0.0.1']),
    });
    expect(r).toMatchObject({ ok: false, error: 'url_not_allowed:private' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('reports a timeout', async () => {
    const err = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    const r = await sendWebhook(input, {
      fetch: vi.fn().mockRejectedValue(err),
      resolve: publicResolve,
    });
    expect(r.error).toBe('timeout');
  });
});

describe('dispatchDelivery', () => {
  const now = new Date('2026-12-14T00:00:00Z');
  const delivery: Delivery = {
    id: 'd1',
    endpointId: 'e1',
    url: 'https://hooks.example.com/in',
    secret: 's3cret',
    event: 'order.created',
    data: { orderId: 'o1' },
    scopeId: 'm1',
    createdAt: now,
    attempts: 0,
  };
  const makeStore = (failures: number): WebhookStore => ({
    recordAttempt: vi.fn().mockResolvedValue(undefined),
    recordEndpointResult: vi.fn().mockResolvedValue(failures),
    pauseEndpoint: vi.fn().mockResolvedValue(undefined),
  });

  it('signs the exact body it sends', async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, status: 200, durationMs: 5 });
    await dispatchDelivery(delivery, {
      store: makeStore(0),
      send,
      headerPrefix: 'acme',
      now: () => now,
    });
    const sent = send.mock.calls[0]?.[0] as { body: string; headers: Record<string, string> };
    expect(sent.body).toBe(deliveryBody(delivery));
    expect(
      verifySignature(sent.headers['x-acme-signature'], sent.body, 's3cret', now.getTime() / 1000),
    ).toBe(true);
    expect(sent.headers['x-acme-event']).toBe('order.created');
  });
  it('marks a success delivered', async () => {
    const store = makeStore(0);
    const send = vi.fn().mockResolvedValue({ ok: true, status: 200, durationMs: 5 });
    await dispatchDelivery(delivery, { store, send, headerPrefix: 'p', now: () => now });
    expect(store.recordAttempt).toHaveBeenCalledWith('d1', expect.anything(), {
      attempts: 1,
      nextAttemptAt: null,
      status: 'delivered',
    });
  });
  it('schedules a retry after a failure', async () => {
    const store = makeStore(1);
    const send = vi.fn().mockResolvedValue({ ok: false, status: 500, durationMs: 5 });
    await dispatchDelivery(delivery, { store, send, headerPrefix: 'p', now: () => now });
    expect(store.recordAttempt).toHaveBeenCalledWith('d1', expect.anything(), {
      attempts: 1,
      nextAttemptAt: new Date('2026-12-14T00:01:00Z'),
      status: 'retrying',
    });
    expect(store.pauseEndpoint).not.toHaveBeenCalled();
  });
  it('gives up after the last try and pauses a failing endpoint', async () => {
    const store = makeStore(20);
    const send = vi.fn().mockResolvedValue({ ok: false, status: 500, durationMs: 5 });
    await dispatchDelivery(
      { ...delivery, attempts: 5 },
      { store, send, headerPrefix: 'p', now: () => now },
    );
    expect(store.recordAttempt).toHaveBeenCalledWith('d1', expect.anything(), {
      attempts: 6,
      nextAttemptAt: null,
      status: 'failed',
    });
    expect(store.pauseEndpoint).toHaveBeenCalledWith('e1', '20 failed deliveries in a row');
  });
  it('builds a ping', () => {
    expect(pingDelivery({ id: 'e1', url: 'https://x', secret: 's' }, now)).toMatchObject({
      event: 'ping',
      attempts: 0,
    });
  });
});
