import { Injectable } from '@nestjs/common';
import { mobileSearchDigits } from '@rawasi/shared';
import type { CmsMessage, Prisma } from '../../../generated/prisma';
import { nameSearch } from '../../../database/name-search';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { ICmsMessagesRepository } from './interfaces/messages.repository.interface';

/** Kept by the database to search by, and read by nobody. */
const omit = { searchText: true, soundText: true } as const;

@Injectable()
export class CmsMessagesRepository implements ICmsMessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    q: { search?: string; status?: 'new' | 'read'; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const digits = q.search ? mobileSearchDigits(q.search) : null;
    const where: Prisma.CmsMessageWhereInput = {
      ...(q.search
        ? {
            OR: [...nameSearch(q.search), ...(digits ? [{ mobile: { contains: digits } }] : [])],
          }
        : {}),
      ...(q.status === 'new' ? { readAt: null } : {}),
      ...(q.status === 'read' ? { readAt: { not: null } } : {}),
    };
    const [rows, total] = await Promise.all([
      db.cmsMessage.findMany({
        where,
        omit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsMessage.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsMessage.findUnique({ where: { id }, omit });
  }

  create(
    data: Pick<CmsMessage, 'name' | 'email' | 'mobile' | 'subject' | 'body' | 'locale'>,
    db: Db = this.prisma,
  ) {
    return db.cmsMessage.create({ data, omit });
  }

  setReadAt(id: string, readAt: Date | null, db: Db = this.prisma) {
    return db.cmsMessage.update({ where: { id }, data: { readAt }, omit });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsMessage.delete({ where: { id } });
  }

  async notifyEmail(db: Db = this.prisma) {
    return (await db.cmsSettings.findFirst({ select: { email: true } }))?.email ?? null;
  }
}
