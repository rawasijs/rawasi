import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type {
  AuditFilter,
  AuditLogView,
  IAuditRepository,
} from './interfaces/audit.repository.interface';

@Injectable()
export class AuditRepository implements IAuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(f: AuditFilter): Promise<{ rows: AuditLogView[]; total: number }> {
    const where: Prisma.AuditLogWhereInput = {
      ...(f.scopeId !== undefined ? { scopeId: f.scopeId } : {}),
      ...(f.entityType ? { entityType: f.entityType } : {}),
      ...(f.entityId ? { entityId: f.entityId } : {}),
      ...(f.actorId ? { actorId: f.actorId } : {}),
      ...(f.action ? { action: f.action } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ at: 'desc' }, { id: 'desc' }],
        skip: f.skip,
        take: f.take,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    // The people's names, in one query (an actor may be a key or the system: no name).
    const ids = [...new Set(rows.filter((r) => r.actorType === 'user').map((r) => r.actorId))];
    const people = ids.length
      ? await this.prisma.user.findMany({
          where: { id: { in: ids } },
          select: { id: true, name: true },
        })
      : [];
    const names = new Map(people.map((p) => [p.id, p.name]));
    return {
      rows: rows.map((r) => ({
        id: r.id,
        entityType: r.entityType,
        entityId: r.entityId,
        action: r.action,
        description: r.description,
        changes: r.changes,
        snapshot: r.snapshot,
        actorType: r.actorType,
        actorId: r.actorId,
        actorName: names.get(r.actorId) ?? null,
        at: r.at,
      })),
      total,
    };
  }

  async entityTypes(scopeId?: string): Promise<string[]> {
    const rows = await this.prisma.auditLog.findMany({
      where: scopeId !== undefined ? { scopeId } : {},
      distinct: ['entityType'],
      select: { entityType: true },
      orderBy: { entityType: 'asc' },
    });
    return rows.map((r) => r.entityType);
  }
}
