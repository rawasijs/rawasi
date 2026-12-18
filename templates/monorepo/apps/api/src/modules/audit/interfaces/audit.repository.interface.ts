export const AUDIT_REPOSITORY = Symbol('AUDIT_REPOSITORY');

export interface AuditLogView {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  description: string | null;
  changes: unknown;
  snapshot: unknown;
  actorType: string;
  actorId: string;
  /** The person's name, when the actor is a person. */
  actorName: string | null;
  at: Date;
}

export interface AuditFilter {
  /** The organization (none: every entry, for a project without organizations). */
  scopeId?: string;
  entityType?: string;
  entityId?: string;
  actorId?: string;
  action?: string;
  skip: number;
  take: number;
}

export interface IAuditRepository {
  findPage(filter: AuditFilter): Promise<{ rows: AuditLogView[]; total: number }>;
  /** The kinds of records the log holds, for the filter. */
  entityTypes(scopeId?: string): Promise<string[]>;
}
