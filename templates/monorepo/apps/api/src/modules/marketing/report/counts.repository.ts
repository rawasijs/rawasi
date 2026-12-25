import { Injectable } from '@nestjs/common';
import type { MarketingChannel } from '@rawasi/marketing';
import type { ConversionEvent } from '@rawasi/marketing/server';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { dayAt, dayIn, type Period } from '../common/days';
import { countsOf, type Counts } from '../common/results';
import type { CountsFilter, ICountsRepository } from './interfaces/counts.repository.interface';

const within = ({ from, to }: Period) => ({ gte: dayAt(from), lte: dayAt(to) });
const visitsIn = (q: CountsFilter) => ({
  day: within(q),
  ...(q.pageId ? { page: q.pageId } : {}),
});
const conversionsIn = (q: CountsFilter) => ({
  day: within(q),
  ...(q.pageId ? { pageId: q.pageId } : {}),
});

type VisitSum = { started: number | null; visits: number | null; contacts: number | null };
const visitCounts = (q: { pageId?: string }, sum: VisitSum): Partial<Counts> => ({
  // The site's visits are counted where they began, a page's wherever they saw it.
  visits: (q.pageId ? sum.visits : sum.started) ?? 0,
  contacts: sum.contacts ?? 0,
});
type Converted = { event: string; _count: number; _sum: { value: bigint | null } };
const converted = (r: Converted): Partial<Counts> =>
  countsOf(r.event as ConversionEvent, r._count, Number(r._sum.value ?? 0));

@Injectable()
export class CountsRepository implements ICountsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async bySource(q: CountsFilter, db: Db = this.prisma) {
    const [visits, conversions] = await Promise.all([
      db.marketingVisit.groupBy({
        by: ['channel', 'campaign'],
        where: visitsIn(q),
        _sum: { started: true, visits: true, contacts: true },
      }),
      db.marketingConversion.groupBy({
        by: ['channel', 'campaign', 'event'],
        where: conversionsIn(q),
        _count: true,
        _sum: { value: true },
      }),
    ]);
    return [
      ...visits.map((r) => ({
        channel: r.channel as MarketingChannel,
        campaign: r.campaign,
        ...visitCounts(q, r._sum),
      })),
      ...conversions.map((r) => ({
        channel: r.channel as MarketingChannel | null,
        campaign: r.campaign,
        ...converted(r),
      })),
    ];
  }

  async byDay(q: CountsFilter, db: Db = this.prisma) {
    const [visits, conversions] = await Promise.all([
      db.marketingVisit.groupBy({
        by: ['day'],
        where: visitsIn(q),
        _sum: { started: true, visits: true, contacts: true },
      }),
      db.marketingConversion.groupBy({
        by: ['day', 'event'],
        where: conversionsIn(q),
        _count: true,
        _sum: { value: true },
      }),
    ]);
    return [
      ...visits.map((r) => ({ day: dayIn(r.day), ...visitCounts(q, r._sum) })),
      ...conversions.map((r) => ({ day: dayIn(r.day), ...converted(r) })),
    ];
  }

  async byPage(pageIds: string[], period: Period, db: Db = this.prisma) {
    if (pageIds.length === 0) return [];
    const [visits, conversions] = await Promise.all([
      db.marketingVisit.groupBy({
        by: ['page'],
        where: { page: { in: pageIds }, day: within(period) },
        _sum: { visits: true, contacts: true },
      }),
      db.marketingConversion.groupBy({
        by: ['pageId', 'event'],
        where: { pageId: { in: pageIds }, day: within(period) },
        _count: true,
        _sum: { value: true },
      }),
    ]);
    return [
      ...visits.map((r) => ({
        pageId: r.page,
        ...visitCounts({ pageId: r.page }, { started: null, ...r._sum }),
      })),
      ...conversions.map((r) => ({ pageId: r.pageId!, ...converted(r) })),
    ];
  }

  async spends(period: Period, db: Db = this.prisma) {
    const rows = await db.marketingSpend.findMany({
      where: { startsOn: { lte: dayAt(period.to) }, endsOn: { gte: dayAt(period.from) } },
      select: {
        channel: true,
        campaign: true,
        startsOn: true,
        endsOn: true,
        amount: true,
        clicks: true,
      },
    });
    return rows.map((r) => ({
      channel: r.channel as MarketingChannel,
      campaign: r.campaign,
      startsOn: dayIn(r.startsOn),
      endsOn: dayIn(r.endsOn),
      amount: Number(r.amount),
      clicks: r.clicks ?? 0,
    }));
  }

  async campaignPages(db: Db = this.prisma) {
    const rows = await db.marketingPage.findMany({
      where: { campaign: { not: null } },
      select: { campaign: true, page: { select: { id: true, title: true } } },
      orderBy: [{ createdAt: 'desc' }, { pageId: 'desc' }],
    });
    return rows.map(({ campaign, page }) => ({ ...page, campaign: campaign! }));
  }

  async spentCampaigns(db: Db = this.prisma) {
    const rows = await db.marketingSpend.groupBy({
      by: ['campaign'],
      where: { campaign: { not: null } },
      _max: { createdAt: true },
      orderBy: { _max: { createdAt: 'desc' } },
    });
    return rows.map((r) => r.campaign!);
  }
}
