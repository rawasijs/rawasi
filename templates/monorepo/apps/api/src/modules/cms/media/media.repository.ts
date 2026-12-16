import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { ICmsMediaRepository, MediaData } from './interfaces/media.repository.interface';

@Injectable()
export class CmsMediaRepository implements ICmsMediaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    q: { search?: string; kind?: 'image' | 'document'; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const where: Prisma.CmsMediaWhereInput = {
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              { alt: { contains: q.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(q.kind === 'image' ? { mime: { startsWith: 'image/' } } : {}),
      ...(q.kind === 'document' ? { NOT: { mime: { startsWith: 'image/' } } } : {}),
    };
    const [rows, total] = await Promise.all([
      db.cmsMedia.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsMedia.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsMedia.findUnique({ where: { id } });
  }

  findByKey(key: string, db: Db = this.prisma) {
    return db.cmsMedia.findUnique({ where: { key } });
  }

  create(data: MediaData, db: Db = this.prisma) {
    return db.cmsMedia.create({ data });
  }

  update(id: string, data: { alt?: string; name?: string }, db: Db = this.prisma) {
    return db.cmsMedia.update({ where: { id }, data });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsMedia.delete({ where: { id } });
  }

  async usage(id: string, db: Db = this.prisma) {
    const [pages, posts, logo] = await Promise.all([
      db.cmsPage.count({ where: { mediaIds: { has: id } } }),
      db.cmsPost.count({ where: { mediaIds: { has: id } } }),
      db.cmsSettings.count({ where: { logoId: id } }),
    ]);
    return { pages, posts, logo: logo > 0 };
  }
}
