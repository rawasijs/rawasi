import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma';
import { anyCase, ignoringCase } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { ICmsRedirectsRepository } from './interfaces/redirects.repository.interface';

@Injectable()
export class CmsRedirectsRepository implements ICmsRedirectsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: { search?: string; skip: number; take: number }, db: Db = this.prisma) {
    const where: Prisma.CmsRedirectWhereInput = q.search
      ? {
          OR: [
            ...anyCase(q.search).map((contains) => ({ fromPath: ignoringCase({ contains }) })),
            { toPath: ignoringCase({ contains: q.search }) },
          ],
        }
      : {};
    const [rows, total] = await Promise.all([
      db.cmsRedirect.findMany({
        where,
        orderBy: [{ fromPath: 'asc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsRedirect.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsRedirect.findUnique({ where: { id } });
  }

  findByPath(fromPath: string, db: Db = this.prisma) {
    return db.cmsRedirect.findUnique({ where: { fromPath } });
  }

  create(data: { fromPath: string; toPath: string }, db: Db = this.prisma) {
    return db.cmsRedirect.create({ data });
  }

  update(id: string, data: { fromPath?: string; toPath?: string }, db: Db = this.prisma) {
    return db.cmsRedirect.update({ where: { id }, data });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsRedirect.delete({ where: { id } });
  }
}
