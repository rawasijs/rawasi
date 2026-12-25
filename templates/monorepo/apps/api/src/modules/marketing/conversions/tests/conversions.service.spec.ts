import type { JobQueue } from '@rawasi/nest-jobs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readTracking } from '../../../cms/tracking/tracking';
import type { ICmsTrackingService } from '../../../cms/tracking/interfaces/tracking.service.interface';
import { CONVERSION_HAPPENED } from '../../connections/jobs/conversion.jobs';
import { ConversionsService } from '../conversions.service';
import type {
  ConversionRow,
  IConversionsRepository,
  NewConversion,
} from '../interfaces/conversions.repository.interface';

/** Half past midnight in Riyadh: the day before in UTC. */
const NOW = new Date('2026-12-24T21:30:00Z');
const PAGE = '8f2f0f3a-5f0b-4a5e-9d7e-2f4f1f0f3a5e';
const lead = { event: 'lead', entityType: 'cms-messages', entityId: 'm-1' } as const;
const payment = { event: 'purchase', entityType: 'bookings', entityId: 'b-1' } as const;

const row = (more: Partial<ConversionRow> = {}): ConversionRow => ({
  id: 'c-1',
  ...lead,
  reference: null,
  value: null,
  pageId: PAGE,
  happenedAt: new Date('2026-12-01T10:00:00Z'),
  attribution: {
    channel: 'snapchat',
    utmSource: 'snapchat',
    utmMedium: 'paid_social',
    utmCampaign: 'Winter Sale',
    utmTerm: null,
    utmContent: null,
    referrer: null,
    landingPath: '/winter',
    adSignals: { scClickId: 'click-1' },
  },
  ...more,
});

describe('ConversionsService', () => {
  let repo: { [K in keyof IConversionsRepository]: ReturnType<typeof vi.fn> };
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  let mode: 'ask' | 'notice' | 'off';
  let service: ConversionsService;
  const made = () => repo.create.mock.calls[0]![0] as NewConversion;

  beforeEach(() => {
    mode = 'ask';
    repo = {
      find: vi.fn().mockResolvedValue(null),
      findById: vi.fn(),
      firstOf: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'c-9' }),
      update: vi.fn(),
      remove: vi.fn(),
      pageAt: vi.fn().mockResolvedValue(null),
      subject: vi.fn(),
    };
    jobs = { enqueue: vi.fn() };
    const tracking = {
      get: () => Promise.resolve({ ...readTracking({ consent: { mode } }), links: [] }),
    };
    service = new ConversionsService(
      repo as unknown as IConversionsRepository,
      tracking as unknown as ICmsTrackingService,
      jobs as unknown as JobQueue,
      () => NOW,
    );
    vi.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
  });

  it('counts a request by the advert that brought it, on its day in Riyadh', async () => {
    await service.happened({
      ...lead,
      pageId: PAGE,
      source: { utmSource: 'snapchat', utmCampaign: 'Winter Sale', landingPath: '/winter' },
    });
    expect(made()).toMatchObject({
      ...lead,
      pageId: PAGE,
      campaign: 'winter-sale',
      day: '2026-12-25',
      happenedAt: NOW,
      value: null,
      attribution: { channel: 'snapchat', utmCampaign: 'Winter Sale', landingPath: '/winter' },
    });
    expect(jobs.enqueue).toHaveBeenCalledWith(CONVERSION_HAPPENED, { conversionId: 'c-9' });
  });

  it('keeps what an advert’s platform knows them by only once they agreed', async () => {
    const source = { gclid: 'click-1', consent: 'denied' } as const;
    const visitor = { ip: '203.0.113.9', userAgent: 'Mozilla/5.0' };
    await service.happened({ ...lead, source, visitor });
    expect(made().attribution).toMatchObject({ channel: 'google_ads', adSignals: null });

    repo.create.mockClear();
    await service.happened({ ...lead, source: { ...source, consent: 'granted' }, visitor });
    expect(made().attribution.adSignals).toMatchObject({ gclid: 'click-1', ip: '203.0.113.9' });
  });

  it('gives it to the page the visit began on, when it was sent from none', async () => {
    repo.pageAt.mockResolvedValue(PAGE);
    await service.happened({
      ...lead,
      source: { landingPath: '/%D8%B9%D8%B1%D8%B6-%D8%A7%D9%84%D8%B4%D8%AA%D8%A7%D8%A1/' },
    });
    expect(repo.pageAt).toHaveBeenLastCalledWith('ar', 'عرض-الشتاء');
    expect(made().pageId).toBe(PAGE);

    await service.happened({ ...lead, source: { landingPath: '/en' } });
    expect(repo.pageAt).toHaveBeenLastCalledWith('en', null);

    repo.pageAt.mockClear();
    await service.happened({ ...lead, source: { landingPath: '/blog/news' } });
    expect(repo.pageAt).not.toHaveBeenCalled();
  });

  it('gives a payment to the visit that brought its booking', async () => {
    repo.firstOf.mockResolvedValue(row());
    await service.happened({ ...payment, value: 115_000, from: 'm-1' });
    expect(repo.firstOf).toHaveBeenCalledWith('m-1');
    expect(made()).toMatchObject({
      ...payment,
      value: 115_000,
      pageId: PAGE,
      campaign: 'winter-sale',
      attribution: { channel: 'snapchat', landingPath: '/winter' },
    });
  });

  it('keeps the advert that brought them back to pay', async () => {
    repo.firstOf.mockResolvedValue(row());
    await service.happened({ ...payment, from: 'm-1', source: { utmSource: 'tiktok' } });
    expect(made()).toMatchObject({ pageId: null, attribution: { channel: 'tiktok' } });
  });

  it('counts what nobody said the source of, without guessing one', async () => {
    await service.happened(payment);
    expect(made()).toMatchObject({ campaign: '', pageId: null, attribution: { channel: null } });
  });

  it('counts a record once: said again, its number and value alone are brought up to date', async () => {
    repo.find.mockResolvedValue(row({ ...payment, value: 115_000 }));
    await service.happened({ ...payment, value: 0 });
    expect(repo.update).toHaveBeenCalledWith('c-1', { reference: undefined, value: 0 });
    expect(repo.create).not.toHaveBeenCalled();
    expect(jobs.enqueue).not.toHaveBeenCalled();

    // Two said it at once: the other one's stands.
    repo.find.mockResolvedValue(null);
    repo.create.mockResolvedValue(null);
    await service.happened(payment);
    expect(jobs.enqueue).not.toHaveBeenCalled();
  });

  it('takes back what does not stand', async () => {
    await service.undone('purchase', 'b-1');
    expect(repo.remove).toHaveBeenCalledWith('purchase', 'b-1');
  });

  it('never fails the record it counts', async () => {
    repo.find.mockRejectedValue(new Error('the database is away'));
    repo.remove.mockRejectedValue(new Error('the database is away'));
    await expect(service.happened(lead)).resolves.toBeUndefined();
    await expect(service.undone('lead', 'm-1')).resolves.toBeUndefined();
    expect(service['logger'].error).toHaveBeenCalledTimes(2);
  });
});
