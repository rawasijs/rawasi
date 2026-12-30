import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { byName } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  ICmsSharedSectionsRepository,
  SharedSectionData,
} from './interfaces/shared-sections.repository.interface';

const select = {
  id: true,
  name: true,
  locale: true,
  block: true,
  version: true,
  updatedBy: { select: { id: true, name: true } },
  createdAt: true,
  updatedAt: true,
} as const;

const where = (q: { search?: string; locale?: string }): Prisma.CmsSharedSectionWhereInput => ({
  ...(q.search ? { searchText: { contains: searchKey(q.search) } } : {}),
  ...(q.locale ? { locale: q.locale } : {}),
});

@Injectable()
export class CmsSharedSectionsRepository implements ICmsSharedSectionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    q: { search?: string; locale?: string; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const [rows, total] = await Promise.all([
      db.cmsSharedSection.findMany({
        where: where(q),
        select,
        orderBy: [...byName(), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsSharedSection.count({ where: where(q) }),
    ]);
    return { rows, total };
  }

  async lookup(
    q: { search?: string; locale?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const option = { id: true, name: true, locale: true } as const;
    const [rows, total, pinned] = await Promise.all([
      db.cmsSharedSection.findMany({
        where: where(q),
        select: option,
        orderBy: [...byName(), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsSharedSection.count({ where: where(q) }),
      q.skip === 0 && q.ids.length > 0
        ? db.cmsSharedSection.findMany({ where: { id: { in: q.ids } }, select: option })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((s) => s.id));
    return { rows: [...pinned, ...rows.filter((s) => !pinnedIds.has(s.id))], total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsSharedSection.findUnique({ where: { id }, select });
  }

  create(data: SharedSectionData, db: Db = this.prisma) {
    return db.cmsSharedSection.create({ data, select: { id: true } });
  }

  async updateIfVersion(
    id: string,
    version: number,
    data: Partial<SharedSectionData>,
    db: Db = this.prisma,
  ) {
    const { count } = await db.cmsSharedSection.updateMany({
      where: { id, version },
      data: { ...data, version: version + 1 },
    });
    return count === 1;
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsSharedSection.delete({ where: { id } });
  }
}
