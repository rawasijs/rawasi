import { Injectable } from '@nestjs/common';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { CalendarKind } from './dto/calendar.dto';
import type {
  CalendarRow,
  ICmsCalendarRepository,
} from './interfaces/calendar.repository.interface';

@Injectable()
export class CmsCalendarRepository implements ICmsCalendarRepository {
  constructor(private readonly prisma: PrismaService) {}

  async between(
    from: Date,
    to: Date,
    kinds: readonly CalendarKind[],
    take: number,
    db: Db = this.prisma,
  ) {
    const q = {
      where: { status: 'published' as const, publishedAt: { gte: from, lt: to } },
      select: { id: true, title: true, locale: true, publishedAt: true },
      orderBy: [{ publishedAt: 'asc' as const }, { id: 'asc' as const }],
      take,
    };
    const [pages, posts] = await Promise.all([
      kinds.includes('page') ? db.cmsPage.findMany(q) : [],
      kinds.includes('post') ? db.cmsPost.findMany(q) : [],
    ]);
    const row =
      (kind: CalendarRow['kind']) =>
      ({ publishedAt, ...e }: (typeof pages)[number]): CalendarRow => ({
        kind,
        ...e,
        at: publishedAt!,
      });
    return [...pages.map(row('page')), ...posts.map(row('post'))]
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, take);
  }
}
