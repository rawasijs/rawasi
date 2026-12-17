import type { Paginated } from '@rawasi/shared';
import type { PermissionGroup, SearchQuery } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';

/** A role as the roles pages show it: one of an organization's, or one of the app's staff's. */
export interface RoleRow {
  id: string;
  name: string;
  description?: string | null;
  permissions: string[];
  /** An organization's owner: every key, never edited or deleted. */
  isOwner: boolean;
  /** What someone invited without a role gets (an organization's roles only). */
  isDefault: boolean;
  /** How many hold it. */
  holders: number;
}

export interface RoleBody {
  name: string;
  description?: string;
  permissions: string[];
  isDefault?: boolean;
}

/** Where a kind of role is kept, and what its keys are named after (`roles:create`…). */
export interface RoleKind {
  resource: 'roles' | 'staff-roles';
  listKey: readonly unknown[];
  catalogKey: readonly unknown[];
  list: (query: SearchQuery) => Promise<Paginated<RoleRow>>;
  /** The keys a role of this kind may hold, by resource. */
  catalog: () => Promise<PermissionGroup[]>;
  save: (id: string | undefined, body: RoleBody) => Promise<{ name: string }>;
  remove: (id: string) => Promise<void>;
  /** An organization's roles: an owner, and one default for new people. */
  ofOrganization: boolean;
}

// rawasi:feature organizations
/** The organization's own roles, which its people edit. */
export const ORGANIZATION_ROLES: RoleKind = {
  resource: 'roles',
  listKey: keys.roles,
  catalogKey: keys.permissions,
  list: async (query) => {
    const page = await api.roles.list(query);
    return { ...page, data: page.data.map((r) => ({ ...r, holders: r.membersCount })) };
  },
  catalog: () => api.roles.permissions(),
  save: (id, body) => (id ? api.roles.update(id, body) : api.roles.create(body)),
  remove: (id) => api.roles.remove(id),
  ofOrganization: true,
};
// rawasi:end organizations

/** The roles of the people who run the app (an organization key among them counts in every one). */
export const STAFF_ROLES: RoleKind = {
  resource: 'staff-roles',
  listKey: keys.staffRoles,
  catalogKey: keys.staffPermissions,
  list: async (query) => {
    const page = await api.platform.roles.list(query);
    return {
      ...page,
      data: page.data.map((r) => ({
        ...r,
        isOwner: false,
        isDefault: false,
        holders: r.usersCount,
      })),
    };
  },
  catalog: () => api.platform.roles.permissions(),
  save: (id, { name, description, permissions }) => {
    const body = { name, description, permissions };
    return id ? api.platform.roles.update(id, body) : api.platform.roles.create(body);
  },
  remove: (id) => api.platform.roles.remove(id),
  ofOrganization: false,
};
