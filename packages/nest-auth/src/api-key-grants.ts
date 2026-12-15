/**
 * What a person may give an API key: only permissions they hold themselves, and never a
 * people-only one. Returns the keys that cannot be granted (empty when the request is fine).
 */
export function ungrantablePermissions(
  requested: readonly string[],
  makerPermissions: readonly string[],
  peopleOnly: readonly string[],
  makerIsAdmin = false,
): string[] {
  const held = new Set(makerPermissions);
  const blocked = new Set(peopleOnly);
  return requested.filter((k) => blocked.has(k) || (!makerIsAdmin && !held.has(k)));
}

/**
 * A key's effective permissions on each request: what it was given AND what its maker holds
 * today, so a maker who loses a right takes it from their keys at once.
 */
export function effectiveKeyPermissions(
  keyPermissions: readonly string[],
  makerPermissionsNow: readonly string[],
  peopleOnly: readonly string[],
  makerIsAdmin = false,
): string[] {
  const held = new Set(makerPermissionsNow);
  const blocked = new Set(peopleOnly);
  return keyPermissions.filter((k) => !blocked.has(k) && (makerIsAdmin || held.has(k)));
}
