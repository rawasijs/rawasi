import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMarketingVisitsRepository } from '../interfaces/visits.interface';
import { COUNTERS_A_DAY, MarketingVisitsService } from '../visits.service';

/** Half past midnight in Riyadh: the day before in UTC. */
const NOW = new Date('2026-12-24T21:30:00Z');
const PAGE = '8f2f0f3a-5f0b-4a5e-9d7e-2f4f1f0f3a5e';
const advert = { utmSource: 'tiktok', utmMedium: 'paid_social', utmCampaign: 'Winter Sale' };
const key = { day: '2026-12-25', page: PAGE, channel: 'tiktok', campaign: 'winter-sale' };

describe('MarketingVisitsService', () => {
  let repo: { [K in keyof IMarketingVisitsRepository]: ReturnType<typeof vi.fn> };
  let service: MarketingVisitsService;

  beforeEach(() => {
    repo = {
      hasPage: vi.fn().mockResolvedValue(true),
      addTo: vi.fn().mockResolvedValue(true),
      countOf: vi.fn().mockResolvedValue(0),
      add: vi.fn(),
    };
    service = new MarketingVisitsService(repo as unknown as IMarketingVisitsRepository, () => NOW);
  });

  it('counts a visit where it began, and each page once a visit', async () => {
    await service.visited({ isNew: true, isNewToPage: true, pageId: PAGE, source: advert });
    expect(repo.addTo).toHaveBeenLastCalledWith(key, { started: 1, visits: 1 });

    await service.visited({ isNew: false, isNewToPage: true, pageId: PAGE, source: advert });
    expect(repo.addTo).toHaveBeenLastCalledWith(key, { visits: 1 });
  });

  it('counts a visit that began on a page of the site’s own as the site’s', async () => {
    await service.visited({ isNew: true, isNewToPage: true });
    expect(repo.addTo).toHaveBeenLastCalledWith(
      { day: '2026-12-25', page: '', channel: 'direct', campaign: '' },
      { started: 1 },
    );
  });

  it('counts nothing for a page seen again', async () => {
    await service.visited({ isNew: false, isNewToPage: false, pageId: PAGE });
    await service.visited({ isNew: false, isNewToPage: true });
    expect(repo.addTo).not.toHaveBeenCalled();
    expect(repo.add).not.toHaveBeenCalled();
  });

  it('counts a press on WhatsApp for the page and the advert', async () => {
    await service.contacted({ pageId: PAGE, source: { click: 'fbclid', utmCampaign: 'x' } });
    expect(repo.addTo).toHaveBeenLastCalledWith(
      { ...key, channel: 'meta', campaign: 'x' },
      { contacts: 1 },
    );
  });

  it('counts a page that is not there as none', async () => {
    repo.hasPage.mockResolvedValue(false);
    await service.contacted({ pageId: PAGE, source: advert });
    expect(repo.addTo).toHaveBeenLastCalledWith({ ...key, page: '' }, { contacts: 1 });
  });

  it('makes a counter that is not there yet', async () => {
    repo.addTo.mockResolvedValue(false);
    await service.contacted({ pageId: PAGE, source: advert });
    expect(repo.add).toHaveBeenCalledWith(key, { contacts: 1 });
  });

  it('keeps no more campaigns a day than a day has', async () => {
    repo.addTo.mockResolvedValue(false);
    repo.countOf.mockResolvedValue(COUNTERS_A_DAY);
    await service.contacted({ pageId: PAGE, source: advert });
    expect(repo.add).toHaveBeenCalledWith({ ...key, campaign: '' }, { contacts: 1 });

    // One without a campaign adds no counter of a stranger's making.
    repo.countOf.mockClear();
    await service.contacted({ pageId: PAGE });
    expect(repo.countOf).not.toHaveBeenCalled();
  });
});
