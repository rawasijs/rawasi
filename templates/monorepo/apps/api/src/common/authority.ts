import { HttpStatus } from '@nestjs/common';
import type { Principal } from '@rawasi/nest-auth';
import type { Prisma } from '../generated/prisma';
import { AppError, ERROR_CODES } from './error-codes';
import { PERMISSION_KEYS } from './permissions';

/** Who is changing someone's permissions: they never give, or take, what they do not hold. */
export interface Actor {
  userId: string;
  isAdmin: boolean;
  permissions: readonly string[];
  /** A program acting for them: it never changes who they are or how they sign in. */
  program?: boolean;
}

export const actorOf = (p: Principal): Actor => ({
  userId: p.userId,
  isAdmin: p.isAdmin === true,
  permissions: p.permissions ?? [],
  ...(p.type === 'api-key' ? { program: true } : {}),
});

/** What a person's permissions are made of. */
export interface Holding {
  /** Their role's keys; none without a role. */
  role: readonly string[];
  /** Given to them besides their role. */
  granted: readonly string[];
  /** Taken from them, whatever their role gives. */
  denied: readonly string[];
}

const KNOWN = new Set(PERMISSION_KEYS);

/**
 * What a person may do: their role's keys and those given to them, less those taken from them.
 * Whoever holds every key whatever these say (an administrator) is not asked here.
 */
export function heldKeys(h: Holding): string[] {
  const denied = new Set(h.denied);
  return [...new Set([...h.role, ...h.granted])].filter((k) => !denied.has(k)).sort();
}

/** The same in a query: the app's staff who hold every one of these keys today. */
export const holding = (keys: readonly string[]): Prisma.UserWhereInput => ({
  OR: [
    { isAdmin: true },
    {
      AND: keys.map((key) => ({
        NOT: { deniedPermissions: { array_contains: [key] } },
        OR: [
          { grantedPermissions: { array_contains: [key] } },
          { role: { permissions: { array_contains: [key] } } },
        ],
      })),
    },
  ],
});

/** The keys among these the actor does not hold (a key the app no longer has counts for nobody). */
export function beyond(actor: Actor, keys: readonly string[]): string[] {
  if (actor.isAdmin) return [];
  const held = new Set(actor.permissions);
  return [...new Set(keys)].filter((k) => KNOWN.has(k) && !held.has(k));
}

/** Refuses giving or taking keys the actor does not hold. */
export function assertHolds(actor: Actor, keys: readonly string[], field?: string): void {
  const missing = beyond(actor, keys);
  if (missing.length > 0)
    throw AppError.of(
      HttpStatus.FORBIDDEN,
      ERROR_CODES.PERMISSION_NOT_YOURS,
      'You cannot give or take a permission you do not hold',
      { ...(field ? { field } : {}), meta: { keys: missing } },
    );
}

/** The catalogue's keys among these, once each and sorted; a key it does not have is refused. */
export function checkedKeys(
  keys: readonly string[],
  field: string,
  allowed: readonly string[] = PERMISSION_KEYS,
): string[] {
  const known = new Set(allowed);
  const unknown = keys.filter((k) => !known.has(k));
  if (unknown.length > 0)
    throw AppError.of(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.UNKNOWN_PERMISSION,
      'Unknown permission',
      { field, meta: { unknown } },
    );
  return [...new Set(keys)].sort();
}

/** What is given to a person and what is taken from them: known keys, none of them in both. */
export function checkedOwn(
  own: { granted: readonly string[]; denied: readonly string[] },
  allowed?: readonly string[],
): { granted: string[]; denied: string[] } {
  const granted = checkedKeys(own.granted, 'granted', allowed);
  const denied = checkedKeys(own.denied, 'denied', allowed);
  const both = granted.filter((k) => denied.includes(k));
  if (both.length > 0)
    throw AppError.of(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'A permission is either given or taken',
      { field: 'denied', meta: { keys: both } },
    );
  return { granted, denied };
}

/** The keys in one list and not in the other: what a change of permissions gives or takes. */
export const changedKeys = (before: readonly string[], after: readonly string[]): string[] => [
  ...after.filter((k) => !before.includes(k)),
  ...before.filter((k) => !after.includes(k)),
];
