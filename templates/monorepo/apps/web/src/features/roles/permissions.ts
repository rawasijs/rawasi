import type { PermissionGroup } from '@starter/api-types';

/** `users:view` → `view`. */
export const actionOf = (key: string) => key.slice(key.indexOf(':') + 1);

/** The role editor's choice after one key is ticked or cleared (kept sorted, like the API). */
export function toggleKey(selected: readonly string[], key: string): string[] {
  const next = new Set(selected);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return [...next].sort();
}

/** How much of a resource a role holds: the group's box is ticked, half-ticked or empty. */
export function groupState(
  selected: readonly string[],
  group: PermissionGroup,
): 'all' | 'some' | 'none' {
  const held = group.keys.filter((k) => selected.includes(k)).length;
  return held === 0 ? 'none' : held === group.keys.length ? 'all' : 'some';
}

/** Ticks or clears every key of a resource. */
export function setGroup(selected: readonly string[], group: PermissionGroup, on: boolean) {
  const next = new Set(selected);
  for (const k of group.keys) {
    if (on) next.add(k);
    else next.delete(k);
  }
  return [...next].sort();
}
