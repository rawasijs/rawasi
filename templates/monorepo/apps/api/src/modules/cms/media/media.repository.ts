import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  ICmsMediaRepository,
  MediaData,
  MediaKind,
} from './interfaces/media.repository.interface';

const image = { mime: { startsWith: 'image/' } };
const film = { mime: { startsWith: 'video/' } };
const KIND_WHERE: Record<MediaKind, Prisma.CmsMediaWhereInput> = {
  // A film's first frame is the film's, not a picture of its own.
  image: { ...image, films: { none: {} } },
  film,
  visual: { OR: [{ ...image, films: { none: {} } }, film] },
  document: { NOT: { OR: [image, film] } },
};
const include = { poster: { select: { key: true } } } as const;

@Injectable()
export class CmsMediaRepository implements ICmsMediaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    q: { search?: string; kind?: MediaKind; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const where: Prisma.CmsMediaWhereInput = {
      ...(q.search ? { searchText: { contains: searchKey(q.search) } } : {}),
      ...(q.kind ? KIND_WHERE[q.kind] : {}),
    };
    const [rows, total] = await Promise.all([
      db.cmsMedia.findMany({
        where,
        include,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsMedia.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsMedia.findUnique({ where: { id }, include });
  }

  findByKey(key: string, db: Db = this.prisma) {
    return db.cmsMedia.findUnique({ where: { key } });
  }

  create(data: MediaData, db: Db = this.prisma) {
    return db.cmsMedia.create({ data, include });
  }

  update(id: string, data: { alt?: string; name?: string }, db: Db = this.prisma) {
    return db.cmsMedia.update({ where: { id }, data, include });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsMedia.delete({ where: { id } });
  }

  async usage(id: string, db: Db = this.prisma) {
    const [pages, posts, logo, films] = await Promise.all([
      db.cmsPage.count({ where: { mediaIds: { array_contains: [id] } } }),
      db.cmsPost.count({ where: { mediaIds: { array_contains: [id] } } }),
      db.cmsSettings.count({
        where: { OR: [{ logoId: id }, { darkLogoId: id }, { iconId: id }] },
      }),
      db.cmsMedia.count({ where: { posterId: id } }),
    ]);
    return { pages, posts, logo: logo > 0, films };
  }
}
