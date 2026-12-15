import type { Role } from '../../../generated/prisma';
import type { Db } from '../../../database/prisma.service';

export const ROLES_REPOSITORY = Symbol('ROLES_REPOSITORY');

export interface RoleWithCount extends Role {
  usersCount: number;
}

export interface RoleData {
  name: string;
  description?: string | null;
  permissions: string[];
  isDefault: boolean;
}

export interface IRolesRepository {
  findPage(
    q: { search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: RoleWithCount[]; total: number }>;
  /** Dropdown rows (id + name), the `ids` given first. */
  lookup(
    q: { search?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string }[]; total: number }>;
  findById(id: string, db?: Db): Promise<RoleWithCount | null>;
  findByName(name: string, db?: Db): Promise<Role | null>;
  create(data: RoleData, db?: Db): Promise<Role>;
  update(id: string, data: Partial<RoleData>, db?: Db): Promise<Role>;
  delete(id: string, db?: Db): Promise<void>;
  /** Only one role is the default for new people. */
  clearDefault(exceptId: string | null, db?: Db): Promise<void>;
}
