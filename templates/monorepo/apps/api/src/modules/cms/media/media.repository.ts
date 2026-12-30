import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { Slice } from '../common/slices';
import { footerMediaIds, readLook } from '../look/look';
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
    const [pages, posts, shared, identity, films, settings] = await Promise.all([
      db.cmsPage.count({ where: { mediaIds: { array_contains: [id] } } }),
      db.cmsPost.count({ where: { mediaIds: { array_contains: [id] } } }),
      db.cmsSharedSection.count({ where: { mediaIds: { array_contains: [id] } } }),
      db.cmsSettings.count({
        where: { OR: [{ logoId: id }, { darkLogoId: id }, { iconId: id }] },
      }),
      db.cmsMedia.count({ where: { posterId: id } }),
      db.cmsSettings.findFirst({ select: { look: true } }),
    ]);
    // The footer's pictures and licences are the identity's too.
    const footer = footerMediaIds(readLook(settings?.look).footer.rows);
    return { pages, posts, shared, logo: identity > 0 || footer.includes(id), films };
  }

  async showing(
    kind: 'film' | 'page' | 'post' | 'shared',
    { id, skip, take }: { id: string } & Slice,
    db: Db = this.prisma,
  ) {
    const orderBy = [{ updatedAt: 'desc' as const }, { id: 'desc' as const }];
    if (kind === 'film') {
      const where = { posterId: id };
      const films = await db.cmsMedia.findMany({ where, orderBy, skip, take });
      return films.map((f) => ({ id: f.id, title: f.name, locale: null }));
    }
    const part = { where: { mediaIds: { array_contains: [id] } }, orderBy, skip, take };
    if (kind === 'shared') {
      const select = { id: true, name: true, locale: true } as const;
      const sections = await db.cmsSharedSection.findMany({ ...part, select });
      return sections.map(({ name, ...s }) => ({ ...s, title: name }));
    }
    const query = { ...part, select: { id: true, title: true, locale: true } };
    return kind === 'page' ? db.cmsPage.findMany(query) : db.cmsPost.findMany(query);
  }
}
