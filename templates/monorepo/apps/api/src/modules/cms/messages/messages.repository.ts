import { Injectable } from '@nestjs/common';
import { mobileSearchDigits } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { nameSearch } from '../../../database/name-search';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  ICmsMessagesRepository,
  NewCmsMessage,
} from './interfaces/messages.repository.interface';

/** What is read of a message: its page by name, and nothing of what is kept only to search by. */
const read = {
  omit: { searchText: true, soundText: true, pageId: true },
  include: { page: { select: { id: true, title: true } } },
} as const;

@Injectable()
export class CmsMessagesRepository implements ICmsMessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: Parameters<ICmsMessagesRepository['findPage']>[0], db: Db = this.prisma) {
    const digits = q.search ? mobileSearchDigits(q.search) : null;
    const where: Prisma.CmsMessageWhereInput = {
      ...(q.search
        ? {
            OR: [...nameSearch(q.search), ...(digits ? [{ mobile: { contains: digits } }] : [])],
          }
        : {}),
      ...(q.status === 'new' ? { readAt: null } : {}),
      ...(q.status === 'read' ? { readAt: { not: null } } : {}),
      ...(q.pageId ? { pageId: q.pageId } : {}),
    };
    const [rows, total] = await Promise.all([
      db.cmsMessage.findMany({
        where,
        ...read,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsMessage.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsMessage.findUnique({ where: { id }, ...read });
  }

  async hasPage(pageId: string, db: Db = this.prisma) {
    return (await db.cmsPage.count({ where: { id: pageId } })) > 0;
  }

  create(data: NewCmsMessage, db: Db = this.prisma) {
    return db.cmsMessage.create({ data, ...read });
  }

  setReadAt(id: string, readAt: Date | null, db: Db = this.prisma) {
    return db.cmsMessage.update({ where: { id }, data: { readAt }, ...read });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsMessage.delete({ where: { id } });
  }

  async notifyEmail(db: Db = this.prisma) {
    return (await db.cmsSettings.findFirst({ select: { email: true } }))?.email ?? null;
  }
}
