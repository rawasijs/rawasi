import { Injectable } from '@nestjs/common';
import { upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  CampaignOfPage,
  IMarketingPagesRepository,
} from './interfaces/pages.repository.interface';

const read = { campaign: true, audience: true } as const;

@Injectable()
export class MarketingPagesRepository implements IMarketingPagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(pageId: string, db: Db = this.prisma) {
    return db.marketingPage.findUnique({ where: { pageId }, select: read });
  }

  findMany(pageIds: string[], db: Db = this.prisma) {
    return db.marketingPage.findMany({
      where: { pageId: { in: pageIds } },
      select: { pageId: true, ...read },
    });
  }

  async save(pageId: string, data: Partial<CampaignOfPage>, db: Db = this.prisma) {
    await upserting(() =>
      db.marketingPage.upsert({
        where: { pageId },
        create: { pageId, ...data },
        update: data,
      }),
    );
  }

  async remove(pageId: string, db: Db = this.prisma) {
    await db.marketingPage.deleteMany({ where: { pageId } });
  }
}
