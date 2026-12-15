import type { Prisma } from '@prisma/client';
import type { AuditEntry, AuditStore } from '@rawasi/audit';
import type { Db } from './db';

export class PrismaAuditStore implements AuditStore<Prisma.TransactionClient> {
  constructor(private readonly db: Db) {}

  async insert(entries: readonly AuditEntry[], tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.db).auditLog.createMany({
      data: entries.map((e) => ({
        id: e.id,
        entityType: e.entityType,
        entityId: e.entityId,
        action: e.action,
        description: e.description ?? null,
        changes: e.changes as unknown as Prisma.InputJsonValue,
        snapshot: (e.snapshot ?? undefined) as Prisma.InputJsonValue | undefined,
        actorType: e.actor.type,
        actorId: e.actor.id,
        onBehalfOf: e.actor.onBehalfOf ?? null,
        scopeId: e.scopeId ?? null,
        requestId: e.requestId ?? null,
        ip: e.ip ?? null,
        metadata: (e.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        at: e.at,
      })),
    });
  }

  /** An entity's history, newest first (the detail page's activity section). */
  history(entityType: string, entityId: string, take = 20) {
    return this.db.auditLog.findMany({
      where: { entityType: entityType.toLowerCase(), entityId },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take,
    });
  }
}
