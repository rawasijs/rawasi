import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import type { Prisma, Role } from '../../../generated/prisma';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  IStaffRolesRepository,
  StaffRoleData,
  StaffRoleWithCount,
} from './interfaces/staff-roles.repository.interface';

const withCount = { _count: { select: { users: true } } } as const;
type RoleRow = Prisma.RoleGetPayload<{ include: typeof withCount }>;
const toRole = ({ _count, searchText: _searchText, ...role }: RoleRow): StaffRoleWithCount => ({
  ...role,
  usersCount: _count.users,
});

@Injectable()
export class StaffRolesRepository implements IStaffRolesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: { search?: string; skip: number; take: number }, db: Db = this.prisma) {
    const where: Prisma.RoleWhereInput = q.search
      ? { searchText: { contains: searchKey(q.search) } }
      : {};
    const [rows, total] = await Promise.all([
      db.role.findMany({
        where,
        include: withCount,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.role.count({ where }),
    ]);
    return { rows: rows.map(toRole), total };
  }

  async lookup(
    q: { search?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const select = { id: true, name: true } as const;
    const where: Prisma.RoleWhereInput = q.search
      ? { searchText: { contains: searchKey(q.search) } }
      : {};
    const [rows, total, pinned] = await Promise.all([
      db.role.findMany({
        where,
        select,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.role.count({ where }),
      q.skip === 0 && q.ids.length > 0
        ? db.role.findMany({ where: { id: { in: q.ids } }, select })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((r) => r.id));
    return { rows: [...pinned, ...rows.filter((r) => !pinnedIds.has(r.id))], total };
  }

  async findById(id: string, db: Db = this.prisma) {
    const row = await db.role.findUnique({ where: { id }, include: withCount });
    return row ? toRole(row) : null;
  }

  findByName(name: string, db: Db = this.prisma): Promise<Role | null> {
    return db.role.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } });
  }

  create(data: StaffRoleData, db: Db = this.prisma): Promise<Role> {
    return db.role.create({ data });
  }

  update(id: string, data: Partial<StaffRoleData>, db: Db = this.prisma): Promise<Role> {
    return db.role.update({ where: { id }, data });
  }

  async delete(id: string, db: Db = this.prisma): Promise<void> {
    await db.role.delete({ where: { id } });
  }
}
