import type { PermissionGroup } from '@starter/api-types';

/** `users:view` → `view`. */
export const actionOf = (key: string) => key.slice(key.indexOf(':') + 1);

/** How much of a group is held: its box is ticked, half-ticked or empty. */
export function groupState(
  selected: readonly string[],
  group: Pick<PermissionGroup, 'keys'>,
): 'all' | 'some' | 'none' {
  const held = group.keys.filter((k) => selected.includes(k)).length;
  return held === 0 ? 'none' : held === group.keys.length ? 'all' : 'some';
}

/**
 * The keys a press on these really turns on or off among a resource's: whoever may change a thing
 * may see it, so adding one brings `view`, and taking `view` takes the rest.
 */
export function withView(keys: readonly string[], group: PermissionGroup, on: boolean): string[] {
  const view = `${group.resource}:view`;
  if (!group.keys.includes(view)) return [...keys];
  if (on) return [...new Set([view, ...keys])];
  return keys.includes(view) ? [...group.keys] : [...keys];
}

/** Keys added to a choice (kept sorted, like the API). */
export const give = (held: readonly string[], keys: readonly string[]) =>
  [...new Set([...held, ...keys])].sort();

export const take = (held: readonly string[], keys: readonly string[]) =>
  held.filter((k) => !keys.includes(k));

/** What is a person's own: keys given to them besides their role's, and keys taken from them. */
export interface Own {
  granted: string[];
  denied: string[];
}

/** Turns keys on or off for one person, keeping only what differs from their role. */
export function setOwn(own: Own, role: readonly string[], keys: readonly string[], on: boolean) {
  return on
    ? {
        granted: give(
          own.granted,
          keys.filter((k) => !role.includes(k)),
        ),
        denied: take(own.denied, keys),
      }
    : {
        granted: take(own.granted, keys),
        denied: give(
          own.denied,
          keys.filter((k) => role.includes(k)),
        ),
      };
}

/** The same person on another role: what it gives or lacks anyway is no longer their own. */
export const onRole = (own: Own, role: readonly string[]): Own => ({
  granted: own.granted.filter((k) => !role.includes(k)),
  denied: own.denied.filter((k) => role.includes(k)),
});

/** What they end up with, as the API counts it (`heldKeys`): shown before it is saved. */
export const heldKeys = (own: Own, role: readonly string[]) =>
  take(give(role, own.granted), own.denied);
