import { uuid } from './engine';
import type { Db } from './prisma.service';

/**
 * Holds an organization's row until the transaction ends. Changes to its owners (a role, a
 * removal, leaving) take it first, so they wait for one another and two at once cannot leave the
 * organization with no owner.
 */
export async function lockOrganization(db: Db, organizationId: string): Promise<void> {
  await db.$queryRaw`SELECT id FROM organizations WHERE id = ${uuid(organizationId)} FOR UPDATE`;
}
