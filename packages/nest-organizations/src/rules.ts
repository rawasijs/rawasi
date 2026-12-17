import { HttpStatus } from '@nestjs/common';
import { AppError } from '@rawasi/nest-common';
import { ORGANIZATION_ERROR_CODES as E } from './errors';

/** Who makes a change in an organization. */
export interface OrganizationActor {
  userId: string;
  /** Holds the owners' role there. */
  isOwner: boolean;
  /** Acts as one of the people who run the app (`OrganizationContext.roleId === null`), not as a member. */
  isOperator?: boolean;
}

/** A member as the rules see them. */
export interface MemberRef {
  userId: string;
  isOwner: boolean;
}

const ownerOnly = () =>
  AppError.of(
    HttpStatus.FORBIDDEN,
    E.ORGANIZATION_OWNER_ONLY,
    'Only an owner can do this to an owner',
  );
const lastOwner = () =>
  AppError.of(
    HttpStatus.CONFLICT,
    E.ORGANIZATION_LAST_OWNER,
    'An organization keeps at least one owner',
  );
const selfChange = (message: string) =>
  AppError.of(HttpStatus.CONFLICT, E.ORGANIZATION_SELF_CHANGE, message);
const mayActOnOwners = (actor: OrganizationActor) => actor.isOwner || actor.isOperator === true;

/**
 * The organization keys a member holds: an owner every one of them (so a new feature reaches the
 * owners at once), anyone else their role's, keeping only organization keys, in catalog order.
 */
export function memberPermissions(
  member: { isOwner: boolean; permissions: readonly string[] },
  organizationKeys: readonly string[],
): string[] {
  if (member.isOwner) return [...organizationKeys];
  const held = new Set(member.permissions);
  return organizationKeys.filter((k) => held.has(k));
}

/**
 * Someone joins (an invitation, or added directly): not a member already, and only an owner (or
 * the people who run the app) brings in an owner.
 */
export function checkNewMember(input: {
  actor: OrganizationActor;
  toOwner: boolean;
  isMember: boolean;
}): void {
  if (input.isMember)
    throw AppError.conflict(E.ORGANIZATION_ALREADY_MEMBER, 'This person is a member already');
  if (input.toOwner && !mayActOnOwners(input.actor)) throw ownerOnly();
}

/**
 * A member's role changes. Nobody changes their own role, except an owner stepping down while
 * another owner remains; only an owner makes, changes or demotes an owner; the last owner stays.
 * `owners` is how many owners the organization has now.
 */
export function checkRoleChange(input: {
  actor: OrganizationActor;
  member: MemberRef;
  toOwner: boolean;
  owners: number;
}): void {
  const { actor, member, toOwner, owners } = input;
  if (actor.userId === member.userId) {
    if (!member.isOwner || toOwner)
      throw selfChange('You cannot change your own role; ask an owner');
    if (owners <= 1) throw lastOwner();
    return;
  }
  if ((member.isOwner || toOwner) && !mayActOnOwners(actor)) throw ownerOnly();
  if (member.isOwner && !toOwner && owners <= 1) throw lastOwner();
}

/** A member is removed by someone else (leaving is `checkLeave`). */
export function checkRemoval(input: {
  actor: OrganizationActor;
  member: MemberRef;
  owners: number;
}): void {
  const { actor, member, owners } = input;
  if (actor.userId === member.userId)
    throw selfChange('You cannot remove yourself; leave the organization instead');
  if (member.isOwner && !mayActOnOwners(actor)) throw ownerOnly();
  if (member.isOwner && owners <= 1) throw lastOwner();
}

/** A member leaves: anyone may, but the last owner stays until another owner is made. */
export function checkLeave(input: { member: MemberRef; owners: number }): void {
  if (input.member.isOwner && input.owners <= 1) throw lastOwner();
}

/**
 * The plan's limit of members (null or undefined: none). Count pending invitations in `count`
 * when they take a seat.
 */
export function checkMemberLimit(
  count: number,
  limit: number | null | undefined,
  adding = 1,
): void {
  if (limit !== null && limit !== undefined && count + adding > limit) {
    throw AppError.of(
      HttpStatus.CONFLICT,
      E.ORGANIZATION_MEMBER_LIMIT,
      `The plan allows ${limit} members`,
      { meta: { limit } },
    );
  }
}

/**
 * The keys a role inside an organization may hold: organization keys only. Returns them once
 * each, in catalog order; anything unknown or the platform's is a 400 naming the keys.
 */
export function cleanRoleKeys(
  keys: readonly string[],
  organizationKeys: readonly string[],
): string[] {
  const allowed = new Set(organizationKeys);
  const bad = [...new Set(keys.filter((k) => !allowed.has(k)))];
  if (bad.length > 0) {
    throw AppError.of(
      HttpStatus.BAD_REQUEST,
      E.ORGANIZATION_ROLE_KEYS_INVALID,
      `A role in an organization cannot hold: ${bad.join(', ')}`,
      { field: 'permissions', meta: { keys: bad } },
    );
  }
  const wanted = new Set(keys);
  return organizationKeys.filter((k) => wanted.has(k));
}

/**
 * Nobody gives what they do not hold: keys added to a role, or a role given to someone (an
 * invitation, a change of role), must all be among the giver's own keys there
 * (`OrganizationContext.permissions`: an owner and a platform admin hold every one). A 403 naming
 * the missing keys.
 */
export function checkGrantable(keys: readonly string[], held: readonly string[]): void {
  const mine = new Set(held);
  const missing = [...new Set(keys.filter((k) => !mine.has(k)))];
  if (missing.length > 0) {
    throw AppError.of(
      HttpStatus.FORBIDDEN,
      E.ORGANIZATION_KEYS_NOT_HELD,
      `You cannot give what you do not hold: ${missing.join(', ')}`,
      { meta: { keys: missing } },
    );
  }
}

/** The owners' role is never changed: they hold every organization key, always. */
export function checkRoleChangeable(role: { isOwner: boolean }): void {
  if (role.isOwner)
    throw AppError.conflict(E.ORGANIZATION_ROLE_PROTECTED, 'The owners’ role cannot be changed');
}

/** A role is deleted: never the owners', never the default one, never one members hold. */
export function checkRoleDeletable(
  role: { isOwner: boolean; isDefault: boolean },
  members: number,
): void {
  checkRoleChangeable(role);
  if (role.isDefault)
    throw AppError.conflict(
      E.ORGANIZATION_ROLE_PROTECTED,
      'Make another role the default before deleting this one',
    );
  if (members > 0) {
    throw AppError.of(
      HttpStatus.CONFLICT,
      E.ORGANIZATION_ROLE_IN_USE,
      'Members still hold this role',
      { meta: { members } },
    );
  }
}

/** A role every new organization starts with. */
export interface OrganizationRoleTemplate {
  /** Stable, never shown: `owner`, `manager`, `member`. */
  key: 'owner' | 'manager' | 'member';
  name: string;
  /** Stored keys; the owners' are never read (they hold every organization key). */
  permissions: string[];
  isOwner: boolean;
  /** The role an invitation gives when none is chosen. */
  isDefault: boolean;
}

/** The default roles' names, by language. */
export const ORGANIZATION_ROLE_NAMES = {
  ar: { owner: 'المالك', manager: 'المدير', member: 'العضو' },
  en: { owner: 'Owner', manager: 'Manager', member: 'Member' },
} as const;

/**
 * The roles a new organization starts with, which its owners then edit: the owners (every key,
 * always), a manager (every organization key there is today) and a member (the `view` keys; the
 * default for invitations). `memberKeys` picks the member's keys instead.
 */
export function defaultOrganizationRoles(
  organizationKeys: readonly string[],
  options: {
    names?: { owner: string; manager: string; member: string };
    memberKeys?: (key: string) => boolean;
  } = {},
): OrganizationRoleTemplate[] {
  const names = options.names ?? ORGANIZATION_ROLE_NAMES.ar;
  const forMember = options.memberKeys ?? ((k: string) => k.endsWith(':view'));
  return [
    { key: 'owner', name: names.owner, permissions: [], isOwner: true, isDefault: false },
    {
      key: 'manager',
      name: names.manager,
      permissions: [...organizationKeys],
      isOwner: false,
      isDefault: false,
    },
    {
      key: 'member',
      name: names.member,
      permissions: organizationKeys.filter(forMember),
      isOwner: false,
      isDefault: true,
    },
  ];
}
