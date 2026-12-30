import type { ConnectionDto } from './dto/connection.dto';
import type { ConnectionRow } from './interfaces/connections.repository.interface';
// rawasi:feature audit
import { STAFF_SCOPE } from './scope';
// rawasi:end audit

export function toDto(c: ConnectionRow, myId: string, works: boolean): ConnectionDto {
  return {
    id: c.id,
    name: c.name,
    kind: c.kind,
    person: { id: c.user.id, name: c.user.name },
    isMine: c.userId === myId,
    isStopped: !works,
    permissions: c.permissions,
    hint: c.hint,
    // An app's moves on with each use: not a date to show.
    expiresAt: c.kind === 'key' ? c.expiresAt : null,
    lastUsedAt: c.lastUsedAt,
    createdAt: c.createdAt,
  };
}
// rawasi:feature audit

/** Whose log it goes in: the organization's, or the app's own. */
export const logScope = (scopeId: string): { scopeId?: string } =>
  scopeId === STAFF_SCOPE ? {} : { scopeId };

/** What the activity log keeps of a connection: who may do what, never its token. */
export function connectionEntry(
  action: 'created' | 'updated' | 'deleted',
  before: ConnectionRow | null,
  after: ConnectionRow | null,
) {
  const row = (after ?? before)!;
  const own = (c: ConnectionRow) => ({ name: c.name, kind: c.kind, permissions: c.permissions });
  return {
    entityType: 'connections',
    entityId: row.id,
    action,
    description: row.name,
    before: before && own(before),
    after: after && own(after),
    ...logScope(row.scopeId),
  };
}
// rawasi:end audit
