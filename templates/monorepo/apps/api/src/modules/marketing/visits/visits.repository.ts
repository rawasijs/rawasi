import { Injectable } from '@nestjs/common';
import { upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { dayAt } from '../common/days';
import type {
  IMarketingVisitsRepository,
  VisitCounts,
  VisitKey,
} from './interfaces/visits.interface';

const where = ({ day, ...key }: VisitKey) => ({ day: dayAt(day), ...key });
const more = ({ started = 0, visits = 0, contacts = 0 }: VisitCounts) => ({
  started: { increment: started },
  visits: { increment: visits },
  contacts: { increment: contacts },
});

@Injectable()
export class MarketingVisitsRepository implements IMarketingVisitsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async hasPage(id: string, db: Db = this.prisma) {
    return (await db.cmsPage.count({ where: { id } })) > 0;
  }

  async addTo(key: VisitKey, counts: VisitCounts, db: Db = this.prisma) {
    const { count } = await db.marketingVisit.updateMany({
      where: where(key),
      data: more(counts),
    });
    return count > 0;
  }

  countOf(day: string, db: Db = this.prisma) {
    return db.marketingVisit.count({ where: { day: dayAt(day) } });
  }

  async add(key: VisitKey, counts: VisitCounts, db: Db = this.prisma) {
    await upserting(() =>
      db.marketingVisit.upsert({
        where: { day_page_channel_campaign: where(key) },
        create: { ...where(key), ...counts },
        update: more(counts),
      }),
    );
  }
}
