import { Injectable } from '@nestjs/common';
import { PrismaService, type Db } from '../../../database/prisma.service';

export const CMS_CHECKLIST_REPOSITORY = Symbol('CMS_CHECKLIST_REPOSITORY');

export interface ICmsChecklistRepository {
  /** Published Arabic pages with no English one. */
  pagesWithoutEnglish(db?: Db): Promise<number>;
  /** Whether the page the home page shows is set, and visitors find it. */
  homeIsLive(now: Date, db?: Db): Promise<boolean>;
}

@Injectable()
export class CmsChecklistRepository implements ICmsChecklistRepository {
  constructor(private readonly prisma: PrismaService) {}

  pagesWithoutEnglish(db: Db = this.prisma) {
    return db.cmsPage.count({
      where: { locale: 'ar', status: 'published', translations: { none: { locale: 'en' } } },
    });
  }

  async homeIsLive(now: Date, db: Db = this.prisma) {
    const live = await db.cmsPage.count({
      where: { homeOf: { some: {} }, status: 'published', publishedAt: { lte: now } },
    });
    return live > 0;
  }
}
