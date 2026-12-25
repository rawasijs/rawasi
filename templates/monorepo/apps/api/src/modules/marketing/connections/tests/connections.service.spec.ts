import type { JobQueue } from '@rawasi/nest-jobs';
import { SecretBox } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../../config/env';
// rawasi:feature audit
import type { IAuditTrail } from '../../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import type { ICmsTrackingService } from '../../../cms/tracking/interfaces/tracking.service.interface';
import { readTracking } from '../../../cms/tracking/tracking';
import type {
  ConversionRow,
  IConversionsRepository,
} from '../../conversions/interfaces/conversions.repository.interface';
import { ConnectionsService } from '../connections.service';
import type {
  ConnectionRow,
  DeliveryRow,
  IConnectionsRepository,
} from '../interfaces/connections.repository.interface';
import type { IConnectionsService } from '../interfaces/connections.service.interface';
import { SEND_CONVERSION, SEND_CONVERSION_TRIES } from '../jobs/conversion.jobs';
import { ConversionHappenedHandler } from '../jobs/conversion-happened.handler';
import { AD_SIGNALS_DAYS, PruneAdSignalsHandler } from '../jobs/prune-ad-signals.handler';
import { SendConversionHandler } from '../jobs/send-conversion.handler';

const NOW = new Date('2026-12-25T04:00:00.000Z');
const box = new SecretBox({ keys: { k1: SecretBox.generateKey() }, currentKeyId: 'k1' });
const row = (more: Partial<ConnectionRow> = {}): ConnectionRow => ({
  provider: 'meta',
  enabled: true,
  secret: box.seal('token-1', 'marketing:meta'),
  testCode: null,
  url: null,
  ...more,
});
const webhook = (more: Partial<ConnectionRow> = {}) =>
  row({ provider: 'webhook', secret: null, url: 'https://8.8.8.8/hook', ...more });
const conversion = (more: Partial<ConversionRow> = {}): ConversionRow => ({
  id: 'c-1',
  event: 'lead',
  entityType: 'cms-messages',
  entityId: 'm-1',
  reference: null,
  value: null,
  pageId: null,
  happenedAt: NOW,
  attribution: {
    channel: 'meta',
    utmSource: 'instagram',
    utmMedium: null,
    utmCampaign: 'winter-sale',
    utmTerm: null,
    utmContent: null,
    referrer: null,
    landingPath: '/winter',
    adSignals: { fbp: 'fb.1.1.1', ip: '203.0.113.9', userAgent: 'Mozilla/5.0' },
  },
  ...more,
});
const delivery = (more: Partial<DeliveryRow> = {}): DeliveryRow => ({
  id: 'd-1',
  provider: 'meta',
  conversionId: 'c-1',
  status: 'pending',
  attempts: 0,
  ...more,
});

describe('ConnectionsService', () => {
  let repo: { [K in keyof IConnectionsRepository]: ReturnType<typeof vi.fn> };
  let conversions: { [K in 'findById' | 'subject']: ReturnType<typeof vi.fn> };
  let http: ReturnType<typeof vi.fn>;
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  // rawasi:feature audit
  let audit: { record: ReturnType<typeof vi.fn> };
  // rawasi:end audit
  let service: ConnectionsService;
  /** What the platform was sent the last time it was told of something. */
  const told = () => (http.mock.lastCall as [{ body: string }])[0].body;

  beforeEach(() => {
    repo = {
      all: vi.fn().mockResolvedValue([row()]),
      find: vi.fn().mockResolvedValue(row()),
      save: vi.fn(),
      stats: vi.fn().mockResolvedValue([]),
      deliveries: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      deliveryOf: vi.fn().mockResolvedValue({ id: 'd-1', status: 'pending' }),
      findDelivery: vi.fn().mockResolvedValue(delivery()),
      updateDelivery: vi.fn(),
      waitAgain: vi.fn().mockResolvedValue(['d-1', 'd-2']),
      prune: vi.fn().mockResolvedValue(0),
    };
    conversions = {
      findById: vi.fn().mockResolvedValue(conversion()),
      subject: vi.fn().mockResolvedValue({
        name: 'نورة',
        phone: '+966551234567',
        email: null,
        details: { subject: 'طلب', message: null, page: 'عرض الشتاء' },
      }),
    };
    http = vi.fn().mockResolvedValue({ status: 200, body: '{"events_received":1}' });
    jobs = { enqueue: vi.fn() };
    // rawasi:feature audit
    audit = { record: vi.fn() };
    // rawasi:end audit
    const tracking = readTracking({ codes: { metaPixel: '123456' } });
    service = new ConnectionsService(
      repo as unknown as IConnectionsRepository,
      conversions as unknown as IConversionsRepository,
      { get: () => Promise.resolve({ ...tracking, links: [] }) } as unknown as ICmsTrackingService,
      http as unknown as ConstructorParameters<typeof ConnectionsService>[3],
      jobs as unknown as JobQueue,
      box,
      () => NOW,
      { SITE_URL: 'https://example.sa' } as Env,
      // rawasi:feature audit
      audit as unknown as IAuditTrail,
      // rawasi:end audit
    );
  });

  it('shows every platform and what each lacks, never a secret', async () => {
    repo.stats.mockResolvedValue([{ provider: 'meta', sent: 4, failed: 1, lastSentAt: NOW }]);
    const all = await service.list();
    expect(all.map((c) => [c.provider, c.ready])).toEqual([
      ['meta', true],
      ['tiktok', false],
      ['snapchat', false],
      ['ga4', false],
      ['webhook', false],
    ]);
    expect(all[0]).toMatchObject({ code: '123456', hasSecret: true, sent: 4, failed: 1 });
    expect(JSON.stringify(all)).not.toContain('token-1');
    expect(repo.stats).toHaveBeenCalledWith(new Date('2026-12-18T04:00:00.000Z'));
  });

  it('seals a secret, and keeps what is left out', async () => {
    await service.update('meta', { secret: 'token-2' });
    const saved = repo.save.mock.calls[0]![0] as ConnectionRow;
    expect(saved).toMatchObject({ provider: 'meta', enabled: true, testCode: null });
    expect(box.open(saved.secret!, 'marketing:meta')).toBe('token-2');
    // rawasi:feature audit
    const recorded = JSON.stringify(audit.record.mock.calls);
    expect(recorded).not.toContain('token-2');
    expect(recorded).not.toContain(saved.secret!);
    // rawasi:end audit
  });

  it('forgets a secret when told to, once it is off', async () => {
    await expect(service.update('meta', { secret: null })).rejects.toMatchObject({ status: 409 });
    await service.update('meta', { secret: null, enabled: false });
    expect(repo.save).toHaveBeenCalledWith(row({ secret: null, enabled: false }));
  });

  it('turns nothing on that could not be told', async () => {
    repo.find.mockResolvedValue(null);
    await expect(service.update('tiktok', { enabled: true })).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'MARKETING_CONNECTION_INCOMPLETE' }] },
    });
    await expect(service.update('webhook', { enabled: true })).rejects.toMatchObject({
      status: 409,
    });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('refuses a webhook that leads inside the network', async () => {
    repo.find.mockResolvedValue(null);
    await expect(
      service.update('webhook', { url: 'https://127.0.0.1/hook' }),
    ).rejects.toMatchObject({ status: 400, response: { errors: [{ field: 'url' }] } });
    await service.update('webhook', { url: 'https://8.8.8.8/hook', enabled: true });
    expect(repo.save).toHaveBeenCalledWith(webhook());
    // Only the webhook has an address.
    await service.update('meta', { url: 'https://8.8.8.8/hook' });
    expect(repo.save).toHaveBeenLastCalledWith(expect.objectContaining({ url: null }));
  });

  it('tries nothing out where the try would be counted as a real one', async () => {
    await expect(service.test('meta')).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'MARKETING_TEST_CODE_NEEDED', field: 'testCode' }] },
    });
    repo.find.mockResolvedValue(null);
    await expect(service.test('meta')).rejects.toMatchObject({
      response: { errors: [{ code: 'MARKETING_CONNECTION_INCOMPLETE' }] },
    });
    expect(http).not.toHaveBeenCalled();
  });

  it('tries a connection out with someone made up, and says what the platform said', async () => {
    repo.find.mockResolvedValue(row({ enabled: false, testCode: 'TEST123' }));
    expect(await service.test('meta')).toEqual({ ok: true, problem: null });
    expect(JSON.parse(told())).toMatchObject({ test_event_code: 'TEST123' });

    http.mockResolvedValue({ status: 400, body: '{"error":{"message":"Invalid token"}}' });
    const refused = await service.test('meta');
    expect(refused.ok).toBe(false);
    expect(refused.problem).toContain('Invalid token');
  });

  it('gives a delivery to each platform connected that may be told', async () => {
    repo.all.mockResolvedValue([row(), row({ provider: 'snapchat', enabled: false }), webhook()]);
    repo.deliveryOf
      .mockResolvedValueOnce({ id: 'd-1', status: 'pending' })
      .mockResolvedValueOnce({ id: 'd-2', status: 'sent' });
    await service.spread('c-1');
    expect(repo.deliveryOf.mock.calls.map(([provider]) => provider as string)).toEqual([
      'meta',
      'webhook',
    ]);
    // One told already (the job ran twice) is not told again.
    expect(jobs.enqueue.mock.calls).toEqual([
      [SEND_CONVERSION, { deliveryId: 'd-1' }, { dedupeKey: 'd-1' }],
    ]);
  });

  it('tells the ad platforms nothing of whoever did not agree', async () => {
    repo.all.mockResolvedValue([row(), webhook()]);
    const quiet = conversion();
    conversions.findById.mockResolvedValue({
      ...quiet,
      attribution: { ...quiet.attribution, adSignals: null },
    });
    await service.spread('c-1');
    expect(repo.deliveryOf.mock.calls.map(([provider]) => provider as string)).toEqual(['webhook']);

    await service.send('d-1', false);
    expect(http).not.toHaveBeenCalled();
    expect(repo.updateDelivery).toHaveBeenCalledWith('d-1', {
      status: 'failed',
      attempts: 1,
      error: 'record_gone',
    });
  });

  it('gives nothing to anyone while nobody is connected', async () => {
    repo.all.mockResolvedValue([row({ enabled: false })]);
    await service.spread('c-1');
    expect(conversions.findById).not.toHaveBeenCalled();
  });

  it('tells a platform by the number the browser told it by', async () => {
    await service.send('d-1', false);
    expect(told()).toContain('m-1');
    // A person’s number leaves sealed, never as it is.
    expect(told()).not.toContain('551234567');
    expect(repo.updateDelivery).toHaveBeenCalledWith('d-1', {
      status: 'sent',
      attempts: 1,
      error: null,
      sentAt: NOW,
    });
  });

  it('tells the project’s own webhook all of it, whatever they agreed to', async () => {
    repo.find.mockResolvedValue(webhook());
    repo.findDelivery.mockResolvedValue(delivery({ provider: 'webhook' }));
    conversions.findById.mockResolvedValue(
      conversion({
        event: 'purchase',
        reference: 'INV-2027-000001',
        value: 115_000,
        attribution: { ...conversion().attribution, adSignals: null },
      }),
    );
    await service.send('d-1', false);
    expect(JSON.parse(told())).toMatchObject({
      event: 'purchase',
      phone: '+966551234567',
      utmCampaign: 'winter-sale',
      url: 'https://example.sa/winter',
      details: { number: 'INV-2027-000001', page: 'عرض الشتاء' },
    });
  });

  it('is told once: a delivery taken is left alone', async () => {
    repo.findDelivery.mockResolvedValue(delivery({ status: 'sent' }));
    await service.send('d-1', false);
    repo.findDelivery.mockResolvedValue(null);
    await service.send('d-1', false);
    expect(http).not.toHaveBeenCalled();
    expect(repo.updateDelivery).not.toHaveBeenCalled();
  });

  it('tries again while nobody answers, until its last try', async () => {
    http.mockResolvedValue({ status: 503, body: '' });
    await expect(service.send('d-1', false)).rejects.toThrow('meta did not take delivery d-1');
    expect(repo.updateDelivery).toHaveBeenLastCalledWith(
      'd-1',
      expect.not.objectContaining({ status: expect.anything() as unknown }),
    );
    await service.send('d-1', true);
    expect(repo.updateDelivery).toHaveBeenLastCalledWith(
      'd-1',
      expect.objectContaining({ status: 'failed' }),
    );
  });

  it('does not try again what was refused', async () => {
    http.mockResolvedValue({ status: 400, body: '{"error":{"message":"Bad pixel"}}' });
    await service.send('d-1', false);
    expect(repo.updateDelivery).toHaveBeenCalledWith(
      'd-1',
      expect.objectContaining({ status: 'failed', attempts: 1 }),
    );
  });

  it('says so of one turned off, or whose record is gone, meanwhile', async () => {
    repo.find.mockResolvedValue(row({ enabled: false }));
    await service.send('d-1', false);
    expect(repo.updateDelivery).toHaveBeenLastCalledWith(
      'd-1',
      expect.objectContaining({ error: 'not_connected' }),
    );
    repo.find.mockResolvedValue(row());
    conversions.subject.mockResolvedValue(null);
    await service.send('d-1', false);
    expect(repo.updateDelivery).toHaveBeenLastCalledWith(
      'd-1',
      expect.objectContaining({ error: 'record_gone' }),
    );
    expect(http).not.toHaveBeenCalled();
  });

  it('tells again what was refused in the last week', async () => {
    expect(await service.retry('meta')).toEqual({ count: 2 });
    expect(repo.waitAgain).toHaveBeenCalledWith('meta', new Date('2026-12-18T04:00:00.000Z'));
    expect(jobs.enqueue).toHaveBeenCalledTimes(2);
  });

  it('pages what was told', async () => {
    const page = await service.deliveries({ page: 2, limit: 20, provider: 'meta' });
    expect(repo.deliveries).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'meta', skip: 20, take: 20 }),
    );
    expect(page.meta).toMatchObject({ page: 2, total: 0 });
  });
});

describe('the jobs that tell the platforms', () => {
  const ctx = { id: 'j', name: 'n', attempt: 1, requestId: 'r' };
  const service = { spread: vi.fn(), send: vi.fn() };
  const connections = service as unknown as IConnectionsService;

  it('hand each its own', async () => {
    await new ConversionHappenedHandler(connections).handle({ conversionId: 'c-1' });
    expect(service.spread).toHaveBeenCalledWith('c-1');
    const send = new SendConversionHandler(connections);
    await send.handle({ deliveryId: 'd-1' }, ctx);
    expect(service.send).toHaveBeenLastCalledWith('d-1', false);
    await send.handle({ deliveryId: 'd-1' }, { ...ctx, attempt: SEND_CONVERSION_TRIES });
    expect(service.send).toHaveBeenLastCalledWith('d-1', true);
  });

  it('forget what matched old requests to adverts', async () => {
    const repo = { prune: vi.fn().mockResolvedValue(0) };
    await new PruneAdSignalsHandler(repo as unknown as IConnectionsRepository, () => NOW).handle();
    const before = new Date(NOW.getTime() - AD_SIGNALS_DAYS * 86_400_000);
    expect(repo.prune).toHaveBeenCalledWith(before);
  });
});
