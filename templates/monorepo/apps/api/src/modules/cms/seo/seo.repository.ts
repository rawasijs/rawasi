import { Injectable } from '@nestjs/common';
import { textList } from '../../../database/engine';
import type { Prisma } from '../../../generated/prisma';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { ICmsSeoRepository } from './interfaces/seo.repository.interface';

const select = {
  id: true,
  locale: true,
  slug: true,
  title: true,
  excerpt: true,
  blocks: true,
  mediaIds: true,
  seoTitle: true,
  seoDescription: true,
  noindex: true,
  coverId: true,
  translationOfId: true,
  translations: { select: { id: true }, take: 1 },
} as const;

@Injectable()
export class CmsSeoRepository implements ICmsSeoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async live(q: { locale?: string; now: Date; take: number }, db: Db = this.prisma) {
    const where = {
      status: 'published' as const,
      publishedAt: { lte: q.now },
      ...(q.locale ? { locale: q.locale } : {}),
    };
    const query = { where, select, orderBy: { updatedAt: 'desc' as const }, take: q.take };
    const [pages, posts] = await Promise.all([
      db.cmsPage.findMany({ ...query, select: { ...select, folder: true } }),
      db.cmsPost.findMany(query),
    ]);
    const media = (e: { mediaIds: Prisma.JsonValue }) => textList(e.mediaIds);
    return {
      pages: pages.map((p) => ({ ...p, mediaIds: media(p) })),
      posts: posts.map((p) => ({ ...p, folder: null, mediaIds: media(p) })),
    };
  }

  async withoutAlt(ids: readonly string[], db: Db = this.prisma) {
    if (ids.length === 0) return [];
    const rows = await db.cmsMedia.findMany({
      where: { id: { in: [...ids] }, alt: '', mime: { startsWith: 'image/' } },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }
}
