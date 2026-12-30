import { Injectable } from '@nestjs/common';
import { anyCase, ignoringCase, upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma';
import type { ICmsMissingRepository } from './interfaces/missing.repository.interface';

@Injectable()
export class CmsMissingRepository implements ICmsMissingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: { search?: string; skip: number; take: number }, db: Db = this.prisma) {
    const where: Prisma.CmsMissingPathWhereInput = q.search
      ? { OR: anyCase(q.search).map((contains) => ({ path: ignoringCase({ contains }) })) }
      : {};
    const [rows, total] = await Promise.all([
      db.cmsMissingPath.findMany({
        where,
        orderBy: [{ hits: 'desc' }, { lastSeenAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsMissingPath.count({ where }),
    ]);
    return { rows, total };
  }

  count(db: Db = this.prisma) {
    return db.cmsMissingPath.count();
  }

  async countAgain(path: string, referrer: string | null, at: Date, db: Db = this.prisma) {
    const { count } = await db.cmsMissingPath.updateMany({
      where: { path },
      data: { hits: { increment: 1 }, lastSeenAt: at, ...(referrer ? { referrer } : {}) },
    });
    return count > 0;
  }

  async add(path: string, referrer: string | null, at: Date, db: Db = this.prisma) {
    // Two visitors at once are both counted.
    await upserting(() =>
      db.cmsMissingPath.upsert({
        where: { path },
        create: { path, referrer, firstSeenAt: at, lastSeenAt: at },
        update: { hits: { increment: 1 }, lastSeenAt: at },
      }),
    );
  }

  async dropLeast(db: Db = this.prisma) {
    const least = await db.cmsMissingPath.findFirst({
      orderBy: [{ hits: 'asc' }, { lastSeenAt: 'asc' }],
      select: { id: true },
    });
    if (least) await this.delete(least.id, db);
  }

  async delete(id: string, db: Db = this.prisma) {
    return (await db.cmsMissingPath.deleteMany({ where: { id } })).count > 0;
  }

  async deletePath(path: string, db: Db = this.prisma) {
    await db.cmsMissingPath.deleteMany({ where: { path } });
  }

  async deleteBefore(at: Date, db: Db = this.prisma) {
    return (await db.cmsMissingPath.deleteMany({ where: { lastSeenAt: { lt: at } } })).count;
  }
}
