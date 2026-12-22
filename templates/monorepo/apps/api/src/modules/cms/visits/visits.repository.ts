import { Injectable } from '@nestjs/common';
import { upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { ICmsVisitsRepository } from './interfaces/visits.repository.interface';

const date = (day: string) => new Date(`${day}T00:00:00Z`);

@Injectable()
export class CmsVisitsRepository implements ICmsVisitsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async add(day: string, isNew: boolean, db: Db = this.prisma) {
    const visits = isNew ? 1 : 0;
    // Two visitors at once are both counted.
    await upserting(() =>
      db.cmsVisit.upsert({
        where: { day: date(day) },
        create: { day: date(day), visits, views: 1 },
        update: { visits: { increment: visits }, views: { increment: 1 } },
      }),
    );
  }

  async between(from: string, to: string, db: Db = this.prisma) {
    const rows = await db.cmsVisit.findMany({
      where: { day: { gte: date(from), lte: date(to) } },
      orderBy: { day: 'asc' },
    });
    return rows.map((r) => ({ ...r, day: r.day.toISOString().slice(0, 10) }));
  }
}
