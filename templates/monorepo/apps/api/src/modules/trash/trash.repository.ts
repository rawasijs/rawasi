import { Injectable } from '@nestjs/common';
import { ignoringCase, textList } from '../../database/engine';
import { PrismaService, type Db } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type { Snapshot } from './common/snapshot';
import type { ITrashRepository } from './interfaces/trash.interface';

const shown = {
  id: true,
  type: true,
  entityId: true,
  title: true,
  deletedAt: true,
  deletedBy: { select: { id: true, name: true } },
} satisfies Prisma.TrashItemSelect;

@Injectable()
export class TrashRepository implements ITrashRepository {
  constructor(private readonly prisma: PrismaService) {}

  async keep(record: Parameters<ITrashRepository['keep']>[0], tx: Db): Promise<void> {
    await tx.trashItem.create({
      data: {
        type: record.type,
        entityId: record.entityId,
        title: record.title.slice(0, 300),
        // rawasi:feature organizations
        organizationId: record.organizationId ?? null,
        // rawasi:end organizations
        data: record.data as unknown as Prisma.InputJsonValue,
        files: [...(record.files ?? [])],
        deletedAt: record.deletedAt,
        deletedById: record.deletedById,
      },
    });
  }

  async findPage(q: Parameters<ITrashRepository['findPage']>[0]) {
    const where: Prisma.TrashItemWhereInput = {
      ...this.inScope(q.scopeId),
      type: { in: [...q.types] },
      ...(q.search ? { title: ignoringCase({ contains: q.search }) } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.trashItem.findMany({
        where,
        select: shown,
        orderBy: [{ deletedAt: 'desc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.trashItem.count({ where }),
    ]);
    return { rows, total };
  }

  async counts(scopeId: string | null) {
    const rows = await this.prisma.trashItem.groupBy({
      by: ['type'],
      where: this.inScope(scopeId),
      _count: { _all: true },
      orderBy: { type: 'asc' },
    });
    return rows.map((r) => ({ type: r.type, count: r._count._all }));
  }

  async find(scopeId: string | null, id: string) {
    const row = await this.prisma.trashItem.findFirst({
      where: { id, ...this.inScope(scopeId) },
      select: { ...shown, data: true, files: true },
    });
    return row && { ...row, data: row.data as unknown as Snapshot, files: textList(row.files) };
  }

  async take(id: string, tx: Db = this.prisma) {
    return (await tx.trashItem.deleteMany({ where: { id } })).count > 0;
  }

  async before(at: Date, take: number) {
    const rows = await this.prisma.trashItem.findMany({
      where: { deletedAt: { lt: at } },
      select: { id: true, type: true, files: true },
      orderBy: [{ deletedAt: 'asc' }, { id: 'asc' }],
      take,
    });
    return rows.map((r) => ({ ...r, files: textList(r.files) }));
  }

  /** Each organization's own; the staff's are in none. */
  private inScope(_scopeId: string | null): Prisma.TrashItemWhereInput {
    return {
      // rawasi:feature organizations
      organizationId: _scopeId,
      // rawasi:end organizations
    };
  }
}
