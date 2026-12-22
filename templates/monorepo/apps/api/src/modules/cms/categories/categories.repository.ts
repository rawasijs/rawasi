import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { byName } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  CategoryData,
  ICmsCategoriesRepository,
} from './interfaces/categories.repository.interface';

const withCount = { _count: { select: { posts: true } } } as const;
type Row = Prisma.CmsCategoryGetPayload<{ include: typeof withCount }>;
const toRow = ({ _count, ...c }: Row) => ({ ...c, postsCount: _count.posts });

const where = (q: { search?: string; locale?: string }): Prisma.CmsCategoryWhereInput => ({
  ...(q.search
    ? {
        OR: [
          { searchText: { contains: searchKey(q.search) } },
          { slug: { contains: q.search.toLowerCase() } },
        ],
      }
    : {}),
  ...(q.locale ? { locale: q.locale } : {}),
});

@Injectable()
export class CmsCategoriesRepository implements ICmsCategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    q: { search?: string; locale?: string; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const w = where(q);
    const [rows, total] = await Promise.all([
      db.cmsCategory.findMany({
        where: w,
        include: withCount,
        orderBy: [{ locale: 'asc' }, ...byName(), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsCategory.count({ where: w }),
    ]);
    return { rows: rows.map(toRow), total };
  }

  async lookup(
    q: { search?: string; locale?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const select = { id: true, name: true, locale: true } as const;
    const w = where(q);
    const [rows, total, pinned] = await Promise.all([
      db.cmsCategory.findMany({
        where: w,
        select,
        orderBy: [...byName(), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsCategory.count({ where: w }),
      q.skip === 0 && q.ids.length > 0
        ? db.cmsCategory.findMany({ where: { id: { in: q.ids } }, select })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((c) => c.id));
    return { rows: [...pinned, ...rows.filter((c) => !pinnedIds.has(c.id))], total };
  }

  async findById(id: string, db: Db = this.prisma) {
    const row = await db.cmsCategory.findUnique({ where: { id }, include: withCount });
    return row ? toRow(row) : null;
  }

  async takenSlugs(locale: string, base: string, exceptId?: string, db: Db = this.prisma) {
    const rows = await db.cmsCategory.findMany({
      where: {
        locale,
        OR: [{ slug: base }, { slug: { startsWith: `${base}-` } }],
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { slug: true },
    });
    return rows.map((r) => r.slug);
  }

  create(data: CategoryData, db: Db = this.prisma) {
    return db.cmsCategory.create({ data, select: { id: true } });
  }

  async update(id: string, data: Partial<CategoryData>, db: Db = this.prisma) {
    await db.cmsCategory.update({ where: { id }, data });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsCategory.delete({ where: { id } });
  }
}
