import type { Db } from '../../../database/prisma.service';

export const ROLES_REPOSITORY = Symbol('ROLES_REPOSITORY');

/** A role inside an organization, with how many members hold it. */
export interface RoleView {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  isOwner: boolean;
  isDefault: boolean;
  membersCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoleData {
  name: string;
  description?: string | null;
  permissions: string[];
  isDefault: boolean;
}

/** Every query is inside one organization: a role of another one is never found. */
export interface IRolesRepository {
  findPage(
    organizationId: string,
    q: { search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: RoleView[]; total: number }>;
  /** Dropdown rows, the `ids` given first. */
  lookup(
    organizationId: string,
    q: { search?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string; isOwner: boolean }[]; total: number }>;
  findById(organizationId: string, id: string, db?: Db): Promise<RoleView | null>;
  findByName(organizationId: string, name: string, db?: Db): Promise<{ id: string } | null>;
  create(organizationId: string, data: RoleData, db?: Db): Promise<{ id: string }>;
  update(organizationId: string, id: string, data: Partial<RoleData>, db?: Db): Promise<void>;
  delete(organizationId: string, id: string, db?: Db): Promise<void>;
  /** Only one role per organization is the default. */
  clearDefault(organizationId: string, exceptId: string, db?: Db): Promise<void>;
}
