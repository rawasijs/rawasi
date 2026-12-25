import type { Paginated } from '@rawasi/shared';
import type { PermissionGroup, SearchQuery } from '@starter/api-types';
// rawasi:feature organizations
import type { Role } from '@starter/api-types';
// rawasi:end organizations
import type { StaffRole } from '@starter/api-types';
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
  createdAt: string;
  updatedAt: string;
}

export interface RoleBody {
  name: string;
  description: string;
  permissions: string[];
  isDefault: boolean;
}

/** Where a kind of role is kept, and what its keys are named after (`roles:create`…). */
export interface RoleKind {
  resource: 'roles' | 'staff-roles';
  /** Its pages' address. */
  to: string;
  queryKey: readonly unknown[];
  catalogKey: readonly unknown[];
  list: (query: SearchQuery) => Promise<Paginated<RoleRow>>;
  get: (id: string) => Promise<RoleRow>;
  create: (body: RoleBody) => Promise<RoleRow>;
  update: (id: string, body: RoleBody) => Promise<RoleRow>;
  remove: (id: string) => Promise<void>;
  /** The keys a role of this kind may hold, by resource. */
  catalog: () => Promise<PermissionGroup[]>;
  /** An organization's roles: an owner, and one default for new people. */
  ofOrganization: boolean;
}

const pageOf = <T>(page: Paginated<T>, row: (r: T) => RoleRow): Paginated<RoleRow> => ({
  ...page,
  data: page.data.map(row),
});
// rawasi:feature organizations

const ofOrganization = (r: Role): RoleRow => ({ ...r, holders: r.membersCount });

/** The organization's own roles, which its people edit. */
export const ORGANIZATION_ROLES: RoleKind = {
  resource: 'roles',
  to: '/roles',
  queryKey: keys.roles,
  catalogKey: keys.permissions,
  list: async (query) => pageOf(await api.roles.list(query), ofOrganization),
  get: async (id) => ofOrganization(await api.roles.get(id)),
  create: async (body) => ofOrganization(await api.roles.create(body)),
  update: async (id, body) => ofOrganization(await api.roles.update(id, body)),
  remove: (id) => api.roles.remove(id),
  catalog: () => api.roles.permissions(),
  ofOrganization: true,
};
// rawasi:end organizations

const ofStaff = (r: StaffRole): RoleRow => ({
  ...r,
  isOwner: false,
  isDefault: false,
  holders: r.usersCount,
});
/** Whether new people get it is an organization's question. */
const staffBody = ({ name, description, permissions }: RoleBody) => ({
  name,
  description,
  permissions,
});

/** The roles of the people who run the app (an organization key among them counts in every one). */
export const STAFF_ROLES: RoleKind = {
  resource: 'staff-roles',
  to: '/platform/roles',
  queryKey: keys.staffRoles,
  catalogKey: keys.staffPermissions,
  list: async (query) => pageOf(await api.platform.roles.list(query), ofStaff),
  get: async (id) => ofStaff(await api.platform.roles.get(id)),
  create: async (body) => ofStaff(await api.platform.roles.create(staffBody(body))),
  update: async (id, body) => ofStaff(await api.platform.roles.update(id, staffBody(body))),
  remove: (id) => api.platform.roles.remove(id),
  catalog: () => api.platform.roles.permissions(),
  ofOrganization: false,
};
