import { Inject, Injectable } from '@nestjs/common';
import type { FieldChange } from '@rawasi/audit';
import type { ListQuery } from '@rawasi/nest-common';
import { paginated, type Paginated } from '@rawasi/shared';
import type { AuditEntryDto, AuditQueryDto } from './dto/audit.dto';
import { AUDIT_REPOSITORY, type IAuditRepository } from './interfaces/audit.repository.interface';
import type { IAuditService } from './interfaces/audit.service.interface';

/** Reads the activity log: newest first, by record, person or kind of change. */
@Injectable()
export class AuditService implements IAuditService {
  constructor(@Inject(AUDIT_REPOSITORY) private readonly repo: IAuditRepository) {}

  async list(q: ListQuery<AuditQueryDto>, scopeId?: string): Promise<Paginated<AuditEntryDto>> {
    const { rows, total } = await this.repo.findPage({
      scopeId,
      entityType: q.entityType,
      entityId: q.entityId,
      actorId: q.actorId,
      action: q.action,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<AuditEntryDto>(
      rows.map((r) => ({
        ...r,
        changes: (r.changes ?? []) as FieldChange[],
        snapshot: (r.snapshot ?? null) as Record<string, unknown> | null,
      })),
      total,
      q.page,
      q.limit,
    );
  }

  entityTypes(scopeId?: string): Promise<string[]> {
    return this.repo.entityTypes(scopeId);
  }
}
