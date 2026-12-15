import { randomUUID } from 'node:crypto';
import { diffChanges, redactSnapshot, type DiffOptions, type FieldChange } from './diff';

export const AUDIT_ACTIONS = [
  'created',
  'updated',
  'deleted',
  'restored',
  'viewed',
  'exported',
  'signed_in',
  'signed_out',
  'custom',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditActor {
  type: 'user' | 'api-key' | 'system';
  id: string;
  /** For an API key: the person it acts for. */
  onBehalfOf?: string;
}

export interface AuditEntry {
  id: string;
  /** Lowercase entity type (`task`, `invoice`): the same value everywhere it is stored or filtered. */
  entityType: string;
  entityId: string;
  action: AuditAction;
  /** Short words for a person ("Status changed to Paid"). Optional; the changes say the rest. */
  description?: string;
  changes: FieldChange[];
  /** For created/deleted: the row as it was, redacted. */
  snapshot?: Record<string, unknown>;
  actor: AuditActor;
  /** Tenant / merchant / organization, when the project has one. */
  scopeId?: string;
  requestId?: string;
  ip?: string;
  metadata?: Record<string, unknown>;
  at: Date;
}

/** Where entries go (an `audit_logs` table, usually in the same transaction as the change). */
export interface AuditStore<Tx = unknown> {
  insert(entries: readonly AuditEntry[], tx?: Tx): Promise<void>;
}

/** Who, from where: read from the request context (`currentContext()` in nest-common). */
export interface AuditContext {
  actor?: AuditActor;
  requestId?: string;
  ip?: string;
}

export interface AuditRecorderOptions<Tx> {
  store: AuditStore<Tx>;
  context?: () => AuditContext | undefined;
  /** Per entity type: fields ignored and redacted. */
  rules?: Readonly<Record<string, DiffOptions>>;
  now?: () => Date;
}

export interface RecordInput {
  entityType: string;
  entityId: string;
  action: AuditAction;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  description?: string;
  scopeId?: string;
  metadata?: Record<string, unknown>;
  /** Overrides the context's actor (jobs, seeds). */
  actor?: AuditActor;
}

const SYSTEM: AuditActor = { type: 'system', id: 'system' };

/**
 * Records audit entries. An update that changed nothing (after ignoring and redacting) writes
 * nothing. Pass the transaction so the entry and the change commit or roll back together.
 */
export class AuditRecorder<Tx = unknown> {
  constructor(private readonly options: AuditRecorderOptions<Tx>) {}

  build(input: RecordInput): AuditEntry | null {
    const type = input.entityType.toLowerCase();
    const rule = this.options.rules?.[type] ?? {};
    const ctx = this.options.context?.() ?? {};
    const changes = input.action === 'updated' ? diffChanges(input.before, input.after, rule) : [];
    if (input.action === 'updated' && changes.length === 0) return null;
    const snapshotSource =
      input.action === 'created' ? input.after : input.action === 'deleted' ? input.before : null;
    return {
      id: randomUUID(),
      entityType: type,
      entityId: input.entityId,
      action: input.action,
      ...(input.description ? { description: input.description } : {}),
      changes,
      ...(snapshotSource ? { snapshot: redactSnapshot(snapshotSource, rule) } : {}),
      actor: input.actor ?? ctx.actor ?? SYSTEM,
      ...(input.scopeId ? { scopeId: input.scopeId } : {}),
      ...(ctx.requestId ? { requestId: ctx.requestId } : {}),
      ...(ctx.ip ? { ip: ctx.ip } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
      at: (this.options.now ?? (() => new Date()))(),
    };
  }

  /** Records one entry; returns it, or null when an update changed nothing worth logging. */
  async record(input: RecordInput, tx?: Tx): Promise<AuditEntry | null> {
    const entry = this.build(input);
    if (entry) await this.options.store.insert([entry], tx);
    return entry;
  }

  /** Several entries in one write (bulk operations). */
  async recordMany(inputs: readonly RecordInput[], tx?: Tx): Promise<AuditEntry[]> {
    const entries = inputs.map((i) => this.build(i)).filter((e): e is AuditEntry => e !== null);
    if (entries.length) await this.options.store.insert(entries, tx);
    return entries;
  }
}

/** The date before which entries may be deleted under a retention of `days`. */
export function retentionCutoff(days: number, now: Date): Date {
  return new Date(now.getTime() - days * 86_400_000);
}
