import type { Role } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const STAFF_ROLES_REPOSITORY = Symbol('STAFF_ROLES_REPOSITORY');

export interface StaffRoleWithCount extends Omit<Role, 'searchText' | 'permissions'> {
  permissions: string[];
  usersCount: number;
}

export interface StaffRoleData {
  name: string;
  description?: string | null;
  permissions: string[];
}

export interface IStaffRolesRepository {
  findPage(
    q: { search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: StaffRoleWithCount[]; total: number }>;
  /** Dropdown rows (id + name), the `ids` given first. */
  lookup(
    q: { search?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string }[]; total: number }>;
  findById(id: string, db?: Db): Promise<StaffRoleWithCount | null>;
  findByName(name: string, db?: Db): Promise<{ id: string } | null>;
  create(data: StaffRoleData, db?: Db): Promise<{ id: string }>;
  update(id: string, data: Partial<StaffRoleData>, db?: Db): Promise<void>;
  delete(id: string, db?: Db): Promise<void>;
  /** Whether this person holds the role. */
  isHeldBy(id: string, userId: string, db?: Db): Promise<boolean>;
}
