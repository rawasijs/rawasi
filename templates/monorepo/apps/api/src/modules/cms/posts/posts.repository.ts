import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma';
import { ignoringCase } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { searchKey } from '../common/content';
import { stateWhere } from '../pages/pages.repository';
import type {
  ICmsPostsRepository,
  PostData,
  PostFilter,
} from './interfaces/posts.repository.interface';

const ref = { id: true, locale: true, slug: true, title: true, status: true } as const;
const person = { select: { id: true, name: true } } as const;
const include = {
  cover: true,
  category: { select: { id: true, name: true, slug: true } },
  author: person,
  updatedBy: person,
  translationOf: { select: ref },
  translations: { select: ref, orderBy: { locale: 'asc' } },
} as const;

@Injectable()
export class CmsPostsRepository implements ICmsPostsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: PostFilter, db: Db = this.prisma) {
    const where: Prisma.CmsPostWhereInput = {
      ...(q.search
        ? {
            OR: [
              { title: ignoringCase({ contains: q.search }) },
              { slug: { contains: q.search.toLowerCase() } },
              { searchText: { contains: searchKey(q.search) } },
            ],
          }
        : {}),
      ...(q.locale ? { locale: q.locale } : {}),
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.tag ? { tags: { array_contains: [q.tag.trim().toLowerCase()] } } : {}),
      ...(q.featured !== undefined ? { featured: q.featured } : {}),
      ...stateWhere(q.state, q.now),
    };
    const [rows, total] = await Promise.all([
      db.cmsPost.findMany({
        where,
        include,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsPost.count({ where }),
    ]);
    return { rows, total };
  }

  async lookup(
    q: { search?: string; locale?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const where: Prisma.CmsPostWhereInput = {
      ...(q.search
        ? {
            OR: [
              { title: ignoringCase({ contains: q.search }) },
              { slug: { contains: q.search.toLowerCase() } },
            ],
          }
        : {}),
      ...(q.locale ? { locale: q.locale } : {}),
    };
    const [rows, total, pinned] = await Promise.all([
      db.cmsPost.findMany({
        where,
        select: ref,
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsPost.count({ where }),
      q.skip === 0 && q.ids.length > 0
        ? db.cmsPost.findMany({ where: { id: { in: q.ids } }, select: ref })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((p) => p.id));
    return { rows: [...pinned, ...rows.filter((p) => !pinnedIds.has(p.id))], total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsPost.findUnique({ where: { id }, include });
  }

  async takenSlugs(locale: string, base: string, exceptId?: string, db: Db = this.prisma) {
    const rows = await db.cmsPost.findMany({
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
    const count = await db.cmsPost.count({
      where: {
        translationOfId: originalId,
        locale,
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
    });
    return count > 0;
  }

  async categoryLocale(id: string, db: Db = this.prisma) {
    const c = await db.cmsCategory.findUnique({ where: { id }, select: { locale: true } });
    return c?.locale ?? null;
  }

  create(data: PostData & { id?: string }, db: Db = this.prisma) {
    return db.cmsPost.create({ data, select: { id: true } });
  }

  async updateIfVersion(
    id: string,
    version: number,
    data: Partial<PostData> & { version: number },
    db: Db = this.prisma,
  ) {
    const { count } = await db.cmsPost.updateMany({ where: { id, version }, data });
    return count === 1;
  }

  async setStatus(
    id: string,
    data: { status: 'draft' | 'published' | 'archived'; publishedAt: Date | null },
    db: Db = this.prisma,
  ) {
    await db.cmsPost.update({ where: { id }, data });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsPost.delete({ where: { id } });
  }
}
