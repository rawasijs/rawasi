import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOTHING } from '../../common/results';
import type { ICountsRepository } from '../interfaces/counts.repository.interface';
import { MarketingReportService } from '../report.service';

const january = { from: '2027-01-01', to: '2027-01-31' };
const page = { page: 1, limit: 20 };

describe('MarketingReportService', () => {
  let repo: { [K in keyof ICountsRepository]: ReturnType<typeof vi.fn> };
  let service: MarketingReportService;

  beforeEach(() => {
    repo = {
      bySource: vi.fn().mockResolvedValue([
        { channel: 'snapchat', campaign: 'winter-sale', visits: 200, contacts: 9 },
        { channel: 'snapchat', campaign: 'winter-sale', leads: 5 },
        { channel: 'tiktok', campaign: 'winter-sale', visits: 80 },
        { channel: 'tiktok', campaign: 'winter-sale', leads: 1 },
        { channel: 'google', campaign: '', visits: 900 },
        { channel: null, campaign: '', purchases: 1, revenue: 115_000 },
      ]),
      byDay: vi.fn().mockResolvedValue([
        { day: '2027-01-02', visits: 30 },
        { day: '2027-01-02', leads: 2 },
      ]),
      byPage: vi.fn(),
      spends: vi.fn().mockResolvedValue([
        {
          channel: 'snapchat',
          campaign: 'Winter Sale',
          startsOn: '2027-01-01',
          endsOn: '2027-01-31',
          amount: 31_000,
          clicks: 62,
        },
      ]),
      campaignPages: vi.fn().mockResolvedValue([
        { id: 'p-2', title: 'عرض الشتاء (إنستقرام)', campaign: 'winter sale' },
        { id: 'p-1', title: 'عرض الشتاء', campaign: 'Winter Sale' },
      ]),
      spentCampaigns: vi.fn().mockResolvedValue(['Winter Sale', 'رمضان 2027']),
    };
    service = new MarketingReportService(repo as unknown as ICountsRepository);
  });

  it('puts what was spent beside what it brought', async () => {
    const { total, channels } = await service.report(january);
    expect(total).toMatchObject({
      visits: 1180,
      contacts: 9,
      leads: 6,
      purchases: 1,
      revenue: 115_000,
      spend: 31_000,
      clicks: 62,
      costPerLead: 5167,
      returnOnSpend: 3.71,
    });
    expect(channels.map((c) => c.channel)).toEqual(['snapchat', 'tiktok', null, 'google']);
    expect(channels[0]).toMatchObject({ visits: 200, leads: 5, spend: 31_000, leadRate: 2.5 });
  });

  it('puts channels that brought the same in one order, whatever order the database gives', async () => {
    const one = (channel: string | null) => ({ channel, campaign: '', leads: 1 });
    repo.spends.mockResolvedValue([]);
    for (const given of [
      [null, 'tiktok', 'snapchat'],
      ['tiktok', 'snapchat', null],
    ]) {
      repo.bySource.mockResolvedValue(given.map(one));
      const { channels } = await service.report(january);
      // The list's own order, and those whose source nobody knows after them.
      expect(channels.map((c) => c.channel)).toEqual(['snapchat', 'tiktok', null]);
    }
  });

  it('compares it with as many days right before', async () => {
    repo.bySource = vi.fn(({ from }: { from: string }) =>
      Promise.resolve(from === '2026-12-01' ? [{ channel: 'x', campaign: '', visits: 7 }] : []),
    );
    repo.spends.mockResolvedValue([]);
    const { total, previous } = await service.report(january);
    expect(total.visits).toBe(0);
    expect(previous.visits).toBe(7);
  });

  it('has every day, quiet ones too, and what was spent on each', async () => {
    const { days } = await service.report(january);
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ day: '2027-01-01', ...NOTHING, spend: 1000, clicks: 2 });
    expect(days[1]).toMatchObject({ day: '2027-01-02', visits: 30, leads: 2, spend: 1000 });
  });

  it('refuses a period backwards or longer than a year', async () => {
    for (const q of [
      { from: '2027-02-01', to: '2027-01-01' },
      { from: '2026-01-01', to: '2027-01-02' },
    ]) {
      const refused = { status: 400, response: { errors: [{ field: 'to' }] } };
      await expect(service.report(q)).rejects.toMatchObject(refused);
      await expect(service.campaigns({ ...page, ...q })).rejects.toMatchObject(refused);
    }
    expect(repo.bySource).not.toHaveBeenCalled();
  });

  it('joins a campaign’s links, bills and pages, however each spells it', async () => {
    const { data, meta } = await service.campaigns({ ...page, ...january });
    expect(meta.total).toBe(1);
    expect(data[0]).toMatchObject({
      key: 'winter-sale',
      name: 'winter sale',
      visits: 280,
      leads: 6,
      spend: 31_000,
      costPerLead: 5167,
      channels: [{ channel: 'snapchat' }, { channel: 'tiktok', leads: 1, spend: 0 }],
      pages: [{ id: 'p-2' }, { id: 'p-1' }],
    });
  });

  it('finds a campaign by name, and what one channel brought it', async () => {
    const one = await service.campaigns({ ...page, ...january, channel: 'tiktok' });
    expect(one.data[0]).toMatchObject({ visits: 80, spend: 0, channels: [{ channel: 'tiktok' }] });
    expect((await service.campaigns({ ...page, ...january, search: 'WINTER' })).meta.total).toBe(1);
    expect((await service.campaigns({ ...page, ...january, search: 'صيف' })).meta.total).toBe(0);
  });

  it('calls one that only a link names as people would read it', async () => {
    repo.bySource.mockResolvedValue([{ channel: 'x', campaign: 'عرض-الصيف', leads: 2 }]);
    const { data } = await service.campaigns({ ...page, ...january, search: 'عرض الصيف' });
    expect(data).toMatchObject([{ key: 'عرض-الصيف', name: 'عرض الصيف', leads: 2, pages: [] }]);
  });

  it('pages the campaigns, the most brought first', async () => {
    repo.bySource.mockResolvedValue(
      Array.from({ length: 25 }, (_, i) => ({ channel: 'x', campaign: `c-${i}`, leads: i })),
    );
    repo.spends.mockResolvedValue([]);
    const second = await service.campaigns({ page: 2, limit: 20, ...january });
    expect(second.meta).toMatchObject({ total: 25, totalPages: 2 });
    expect(second.data.map((c) => c.key)).toEqual(['c-4', 'c-3', 'c-2', 'c-1', 'c-0']);
  });

  it('offers the campaigns known, each once, the chosen first', async () => {
    const all = await service.lookup({ page: 1, limit: 15 });
    expect(all.data).toEqual([
      { id: 'winter-sale', label: 'winter sale' },
      { id: 'رمضان-2027', label: 'رمضان 2027' },
    ]);
    const chosen = await service.lookup({
      page: 1,
      limit: 15,
      search: 'winter',
      includeIds: ['رمضان-2027'],
    });
    expect(chosen.data.map((c) => c.id)).toEqual(['رمضان-2027', 'winter-sale']);
    expect(chosen.meta.total).toBe(1);
  });
});
