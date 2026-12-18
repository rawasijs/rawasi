import type { Principal } from '@rawasi/nest-auth';
// rawasi:feature organizations
import { organizationOf } from '@rawasi/nest-organizations';
// rawasi:end organizations

/** The one scope of an app without organizations. */
export const DEFAULT_SCOPE = 'default';

/**
 * Where a request's conversations belong, and the keys held there besides the person's own.
 * rawasi:feature organizations
 * The organization the request acts in (`x-organization-id`), and the person's keys there.
 * rawasi:end organizations
 */
function scopeOf(_request: unknown): { scopeId: string; keys: readonly string[] } {
  // rawasi:feature organizations
  if (_request) {
    const organization = organizationOf(_request);
    return { scopeId: organization.id, keys: organization.permissions };
  }
  // rawasi:end organizations
  return { scopeId: DEFAULT_SCOPE, keys: [] };
}

/** The request's scope, and what its person may call: their staff role's keys and the scope's. */
export function accessOf(
  principal: Principal,
  request: unknown,
): { scopeId: string; can: (key: string) => boolean } {
  const { scopeId, keys } = scopeOf(request);
  const held = new Set([...(principal.permissions ?? []), ...keys]);
  return { scopeId, can: (key) => principal.isAdmin === true || held.has(key) };
}
