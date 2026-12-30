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
  /** The person's name: who did it, or whom a program did it for. */
  actorName: string | null;
  // rawasi:feature connections
  /** The program that did it for them. */
  via: string | null;
  // rawasi:end connections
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
