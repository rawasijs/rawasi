import type { RecordInput } from '@rawasi/audit';
import type { Db } from '../../../database/prisma.service';

/** Records a change in the activity log: inject with `@Inject(AUDIT)`. */
export const AUDIT = Symbol('AUDIT');

/**
 * What a service records after a write: `entityType` is its resource (`roles`, `invoices`),
 * `before`/`after` the record (an update keeps only the fields that changed; secrets are hidden),
 * `scopeId` the organization. Who and from which request come from the request's context. Pass
 * `tx` inside a transaction, so the entry commits or rolls back with the change.
 */
export interface IAuditTrail {
  record(input: RecordInput, tx?: Db): Promise<void>;
}
