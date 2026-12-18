import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type { AuditEntryDto, AuditQueryDto } from '../dto/audit.dto';

export const AUDIT_SERVICE = Symbol('AUDIT_SERVICE');

export interface IAuditService {
  list(q: ListQuery<AuditQueryDto>, scopeId?: string): Promise<Paginated<AuditEntryDto>>;
  entityTypes(scopeId?: string): Promise<string[]>;
}
