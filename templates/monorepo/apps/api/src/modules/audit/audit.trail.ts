import { Inject, Injectable } from '@nestjs/common';
import { AuditRecorder, type AuditEntry, type RecordInput } from '@rawasi/audit';
import { currentContext } from '@rawasi/nest-common';
import { CLOCK, type Clock } from '../../common/clock';
import type { Prisma } from '../../generated/prisma';
import { PrismaService, type Db } from '../../database/prisma.service';
import type { IAuditTrail } from './interfaces/audit-trail.interface';

/** The activity log's writer: @rawasi/audit's recorder over the `audit_logs` table. */
@Injectable()
export class AuditTrail implements IAuditTrail {
  private readonly recorder: AuditRecorder<Db>;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) now: Clock,
  ) {
    this.recorder = new AuditRecorder<Db>({
      store: { insert: (entries, tx) => this.insert(entries, tx) },
      context: () => {
        const ctx = currentContext();
        return ctx ? { actor: ctx.actor, requestId: ctx.requestId || undefined } : undefined;
      },
      now,
    });
  }

  async record(input: RecordInput, tx?: Db): Promise<void> {
    await this.recorder.record(
      { ...input, before: withoutTimestamps(input.before), after: withoutTimestamps(input.after) },
      tx,
    );
  }

  private async insert(entries: readonly AuditEntry[], tx?: Db): Promise<void> {
    await (tx ?? this.prisma).auditLog.createMany({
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
}

/** A record's own fields: its timestamps change on every save and say nothing a person needs. */
function withoutTimestamps(row: Record<string, unknown> | null | undefined) {
  if (!row) return row;
  const { createdAt: _c, updatedAt: _u, ...rest } = row;
  return rest;
}
