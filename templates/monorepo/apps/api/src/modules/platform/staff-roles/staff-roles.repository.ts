import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { byName, ignoringCase, textList } from '../../../database/engine';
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
  permissions: textList(role.permissions),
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
        orderBy: [...byName(), { id: 'asc' }],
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
        orderBy: [...byName(), { id: 'asc' }],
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

  findByName(name: string, db: Db = this.prisma) {
    return db.role.findFirst({
      where: { name: ignoringCase({ equals: name }) },
      select: { id: true },
    });
  }

  create(data: StaffRoleData, db: Db = this.prisma) {
    return db.role.create({ data, select: { id: true } });
  }

  async update(id: string, data: Partial<StaffRoleData>, db: Db = this.prisma): Promise<void> {
    await db.role.update({ where: { id }, data });
  }

  async isHeldBy(id: string, userId: string, db: Db = this.prisma) {
    return (await db.user.count({ where: { id: userId, roleId: id } })) > 0;
  }

  async delete(id: string, db: Db = this.prisma): Promise<void> {
    await db.role.delete({ where: { id } });
  }
}
