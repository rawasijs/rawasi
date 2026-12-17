import type { Principal } from '@rawasi/nest-auth';
import {
  memberPermissions,
  type OrganizationActor,
  type OrganizationContext,
} from '@rawasi/nest-organizations';
import { ORGANIZATION_KEYS } from './permissions';

/**
 * Who acts in the organization, as the owners' rules see them: an owner there, or one of the
 * app's staff acting there as no member (`roleId` null).
 */
export const actorIn = (organization: OrganizationContext, me: Principal): OrganizationActor => ({
  userId: me.userId,
  isOwner: organization.isOwner,
  isOperator: organization.roleId === null,
});

/**
 * The organization keys someone holds in one organization, as the access checker decides them: a
 * platform admin every one; anyone else their role's there (an owner every one) and those of
 * their staff role, which count in every organization.
 */
export function keysIn(
  member: { isOwner: boolean; permissions: readonly string[] } | null,
  person: { isAdmin: boolean; permissions: readonly string[] },
): string[] {
  if (person.isAdmin) return [...ORGANIZATION_KEYS];
  const held = new Set([
    ...person.permissions,
    ...(member ? memberPermissions(member, ORGANIZATION_KEYS) : []),
  ]);
  return ORGANIZATION_KEYS.filter((k) => held.has(k));
}
