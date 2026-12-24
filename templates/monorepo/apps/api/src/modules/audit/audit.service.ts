import { Inject, Injectable } from '@nestjs/common';
import type { FieldChange } from '@rawasi/audit';
import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import { paginated, type Locale, type Paginated } from '@rawasi/shared';
import { pageOfHeld } from '../../common/held-list';
import { PERMISSION_CATALOG } from '../../common/permissions';
import type { AuditEntryDto, AuditQueryDto, AuditTypeOptionDto } from './dto/audit.dto';
import { AUDIT_REPOSITORY, type IAuditRepository } from './interfaces/audit.repository.interface';
import type { IAuditService } from './interfaces/audit.service.interface';

/** A kind of record is called what its permissions are; its own name for one that has none. */
const NAMES = new Map(PERMISSION_CATALOG.map((r) => [r.resource, r.label]));
const nameOf = (type: string, locale: Locale) => NAMES.get(type)?.[locale] ?? type;

/** Reads the activity log: newest first, by record, person or kind of change. */
@Injectable()
export class AuditService implements IAuditService {
  constructor(@Inject(AUDIT_REPOSITORY) private readonly repo: IAuditRepository) {}

  async list(
    q: ListQuery<AuditQueryDto>,
    locale: Locale,
    scopeId?: string,
  ): Promise<Paginated<AuditEntryDto>> {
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
        entityLabel: nameOf(r.entityType, locale),
        changes: (r.changes ?? []) as FieldChange[],
        snapshot: (r.snapshot ?? null) as Record<string, unknown> | null,
      })),
      total,
      q.page,
      q.limit,
    );
  }

  async entityTypes(
    q: ListQuery<LookupQueryDto>,
    locale: Locale,
    scopeId?: string,
  ): Promise<Paginated<AuditTypeOptionDto>> {
    const kinds = (await this.repo.entityTypes(scopeId)).map((id): AuditTypeOptionDto => ({
      id,
      label: nameOf(id, locale),
    }));
    return pageOfHeld(kinds, q, { id: (k) => k.id, words: (k) => `${k.label} ${k.id}` });
  }
}
