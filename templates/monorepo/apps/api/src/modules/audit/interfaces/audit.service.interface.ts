import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import type { Locale, Paginated } from '@rawasi/shared';
import type { AuditEntryDto, AuditQueryDto, AuditTypeOptionDto } from '../dto/audit.dto';

export const AUDIT_SERVICE = Symbol('AUDIT_SERVICE');

export interface IAuditService {
  /** Each kind of record is called what its permissions are («المدن»), in the reader's language. */
  list(
    q: ListQuery<AuditQueryDto>,
    locale: Locale,
    scopeId?: string,
  ): Promise<Paginated<AuditEntryDto>>;
  /** The kinds of records the log holds, for its filter. */
  entityTypes(
    q: ListQuery<LookupQueryDto>,
    locale: Locale,
    scopeId?: string,
  ): Promise<Paginated<AuditTypeOptionDto>>;
}
