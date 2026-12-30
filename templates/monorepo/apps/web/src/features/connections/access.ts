import type { PermissionGroup } from '@starter/api-types';

/** How far a program may go, from the least: the everyday choices, then one by one. */
export const LEVELS = ['read', 'write', 'all', 'custom'] as const;
export type Level = (typeof LEVELS)[number];

/** Holds what customers wrote about themselves: given only with everything, or by hand. */
const PERSONAL = ['cms-messages', 'whatsapp', 'follow-ups'];
/** The people of the app and what they did, likewise. */
const PEOPLE = 'team';

const actionOf = (key: string) => key.slice(key.indexOf(':') + 1);

/** The permissions a level gives, of what this person may give. */
export function permissionsOf(level: Exclude<Level, 'custom'>, groups: PermissionGroup[]) {
  if (level === 'all') return groups.flatMap((g) => g.keys).sort();
  const actions = level === 'read' ? ['view'] : ['view', 'create', 'update'];
  return groups
    .filter((g) => g.section.key !== PEOPLE && !PERSONAL.includes(g.resource))
    .flatMap((g) => g.keys.filter((key) => actions.includes(actionOf(key))))
    .sort();
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && [...a].sort().every((key, i) => key === b[i]);

/** The level these permissions are, `custom` when they are none of them. */
export function levelOf(permissions: readonly string[], groups: PermissionGroup[]): Level {
  if (permissions.length === 0) return 'custom';
  const levels = ['read', 'write', 'all'] as const;
  return levels.find((l) => same(permissions, permissionsOf(l, groups))) ?? 'custom';
}

/** Those worth choosing between: a level that gives nothing, or no more than a lesser one, is not. */
export const offeredLevels = (groups: PermissionGroup[]): Level[] =>
  LEVELS.filter((level, i) => {
    if (level === 'custom') return true;
    const gives = permissionsOf(level, groups);
    const lesser = LEVELS.slice(0, i) as Exclude<Level, 'custom'>[];
    return gives.length > 0 && !lesser.some((l) => same(gives, permissionsOf(l, groups)));
  });
