import { Injectable } from '@nestjs/common';
import type { PublishState } from '@rawasi/cms';
import type { Prisma } from '../../../generated/prisma';
import { ignoringCase } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { searchKey } from '../common/content';
import type {
  ICmsPagesRepository,
  PageData,
  PageFilter,
} from './interfaces/pages.repository.interface';

const ref = { id: true, locale: true, slug: true, title: true, status: true } as const;
/** A page to be linked to. */
const picked = { ...ref, folder: true } as const;
const home = { homeOf: { select: { id: true } } } as const;
const include = {
  cover: true,
  ...home,
  updatedBy: { select: { id: true, name: true } },
  translationOf: { select: { ...ref, ...home } },
  translations: { select: ref, orderBy: { locale: 'asc' } },
} as const;

/** The stored status and date behind a state as people read it. */
export function stateWhere(state: PublishState | undefined, now: Date) {
  switch (state) {
    case 'draft':
    case 'archived':
      return { status: state };
    case 'published':
      return { status: 'published' as const, publishedAt: { lte: now } };
    case 'scheduled':
      return { status: 'published' as const, publishedAt: { gt: now } };
    default:
      return {};
  }
}

const searchWhere = (search?: string): Prisma.CmsPageWhereInput =>
  search
    ? {
        OR: [
          { title: ignoringCase({ contains: search }) },
          { slug: { contains: search.toLowerCase() } },
          { folder: { contains: search.toLowerCase() } },
          { searchText: { contains: searchKey(search) } },
        ],
      }
    : {};

@Injectable()
export class CmsPagesRepository implements ICmsPagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: PageFilter, db: Db = this.prisma) {
    const where: Prisma.CmsPageWhereInput = {
      ...searchWhere(q.search),
      ...(q.locale ? { locale: q.locale } : {}),
      ...stateWhere(q.state, q.now),
      // rawasi:feature marketing
      ...(q.campaign === undefined ? {} : { marketing: q.campaign ? { isNot: null } : null }),
      // rawasi:end marketing
    };
    const [rows, total] = await Promise.all([
      db.cmsPage.findMany({
        where,
        include,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsPage.count({ where }),
    ]);
    return { rows, total };
  }

  async lookup(
    q: { search?: string; locale?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const where: Prisma.CmsPageWhereInput = {
      ...searchWhere(q.search),
      ...(q.locale ? { locale: q.locale } : {}),
    };
    const [rows, total, pinned] = await Promise.all([
      db.cmsPage.findMany({
        where,
        select: picked,
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsPage.count({ where }),
      q.skip === 0 && q.ids.length > 0
        ? db.cmsPage.findMany({ where: { id: { in: q.ids } }, select: picked })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((p) => p.id));
    return { rows: [...pinned, ...rows.filter((p) => !pinnedIds.has(p.id))], total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsPage.findUnique({ where: { id }, include });
  }

  async takenSlugs(locale: string, base: string, exceptId?: string, db: Db = this.prisma) {
    const rows = await db.cmsPage.findMany({
      where: {
        locale,
        OR: [{ slug: base }, { slug: { startsWith: `${base}-` } }],
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { slug: true },
    });
    return rows.map((r) => r.slug);
  }

  async translationOf(originalId: string, locale: string, exceptId?: string, db: Db = this.prisma) {
    const count = await db.cmsPage.count({
      where: {
        translationOfId: originalId,
        locale,
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
    });
    return count > 0;
  }

  create(data: PageData, db: Db = this.prisma) {
    return db.cmsPage.create({ data, select: { id: true } });
  }

  async updateIfVersion(
    id: string,
    version: number,
    data: Partial<PageData> & { version: number },
    db: Db = this.prisma,
  ) {
    const { count } = await db.cmsPage.updateMany({ where: { id, version }, data });
    return count === 1;
  }

  async setStatus(
    id: string,
    data: { status: 'draft' | 'published' | 'archived'; publishedAt: Date | null },
    db: Db = this.prisma,
  ) {
    await db.cmsPage.update({ where: { id }, data });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsPage.delete({ where: { id } });
  }
}
