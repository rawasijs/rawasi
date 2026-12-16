import type { Localized } from './locale';

/**
 * Permission keys are `resource:action`, lowercase, kebab-case: `tasks:view`, `api-keys:create`,
 * `approvals:approve`. Never dot-format, never a role name.
 */
export const PERMISSION_KEY_PATTERN = /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/;

export const CRUD_ACTIONS = ['view', 'create', 'update', 'delete'] as const;
export type CrudAction = (typeof CRUD_ACTIONS)[number];

export function isPermissionKey(value: unknown): value is string {
  return typeof value === 'string' && PERMISSION_KEY_PATTERN.test(value);
}

export function permissionKey(resource: string, action: string): string {
  const key = `${resource}:${action}`;
  if (!PERMISSION_KEY_PATTERN.test(key)) throw new Error(`Invalid permission key: ${key}`);
  return key;
}

/** `tasks` → tasks:view, tasks:create, tasks:update, tasks:delete (+ any extra actions). */
export function crudPermissions(resource: string, extra: readonly string[] = []): string[] {
  return [...CRUD_ACTIONS, ...extra].map((a) => permissionKey(resource, a));
}

/** One resource in a project's permission catalog, with labels for the permission picker. */
export interface PermissionResource {
  resource: string;
  label: Localized;
  actions: readonly string[];
  /** Keys only a person may hold, never an API key or an assistant. */
  peopleOnly?: readonly string[];
  /**
   * Keys held across the whole app by the people who run it (its platform roles), never by a role
   * inside one organization: the public site's content, everyone's subscriptions. The rest are
   * organization keys, held by each organization's own roles (@rawasi/nest-organizations).
   */
  platform?: readonly string[];
}

/** Every key in a catalog, checked for format and duplicates (call it in a test). */
export function catalogKeys(catalog: readonly PermissionResource[]): string[] {
  const keys = catalog.flatMap((r) => r.actions.map((a) => permissionKey(r.resource, a)));
  const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (dupes.length > 0) throw new Error(`Duplicate permission keys: ${dupes.join(', ')}`);
  return keys;
}

/** The keys a catalog marks as people-only. */
export function peopleOnlyKeys(catalog: readonly PermissionResource[]): string[] {
  return catalog.flatMap((r) => (r.peopleOnly ?? []).map((a) => permissionKey(r.resource, a)));
}

/** The keys a catalog marks as the platform's (an action missing from `actions` is an error). */
export function platformKeys(catalog: readonly PermissionResource[]): string[] {
  return catalog.flatMap((r) =>
    (r.platform ?? []).map((a) => {
      if (!r.actions.includes(a))
        throw new Error(`${r.resource}: platform action "${a}" is not one of its actions`);
      return permissionKey(r.resource, a);
    }),
  );
}

/** Every key a role inside an organization may hold: all but the platform's. */
export function organizationKeys(catalog: readonly PermissionResource[]): string[] {
  const platform = new Set(platformKeys(catalog));
  return catalogKeys(catalog).filter((k) => !platform.has(k));
}

/** Plain functions (no `this`): `const { can } = useCan()` is safe, and lint knows it. */
export interface Can {
  can: (key: string) => boolean;
  canAll: (...keys: string[]) => boolean;
  canAny: (...keys: string[]) => boolean;
}

/**
 * Checks against a set of granted keys, on the server or in the UI. `isAdmin` grants everything
 * (a platform admin); never a role-name check.
 */
export function createCan(granted: Iterable<string>, isAdmin = false): Can {
  const set = new Set(granted);
  const can = (key: string) => isAdmin || set.has(key);
  return {
    can,
    canAll: (...keys) => keys.every(can),
    canAny: (...keys) => keys.some(can),
  };
}
