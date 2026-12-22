import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../../generated/prisma';
import { byName, ignoringCase, textList } from '../../database/engine';
import { PrismaService, type Db } from '../../database/prisma.service';
import type { IRolesRepository, RoleData, RoleView } from './interfaces/roles.repository.interface';

const withCount = { _count: { select: { members: true } } } as const;
type RoleRow = Prisma.OrganizationRoleGetPayload<{ include: typeof withCount }>;
const toView = ({
  _count,
  organizationId: _organizationId,
  searchText: _searchText,
  ...role
}: RoleRow): RoleView => ({
  ...role,
  permissions: textList(role.permissions),
  membersCount: _count.members,
});
const named = (organizationId: string, search?: string): Prisma.OrganizationRoleWhereInput => ({
  organizationId,
  ...(search ? { searchText: { contains: searchKey(search) } } : {}),
});
// The owners' role first, then by name.
const order = (): Prisma.OrganizationRoleOrderByWithRelationInput[] => [
  { isOwner: 'desc' },
  ...byName(),
  { id: 'asc' },
];

@Injectable()
export class RolesRepository implements IRolesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    organizationId: string,
    q: { search?: string; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const where = named(organizationId, q.search);
    const [rows, total] = await Promise.all([
      db.organizationRole.findMany({
        where,
        include: withCount,
        orderBy: order(),
        skip: q.skip,
        take: q.take,
      }),
      db.organizationRole.count({ where }),
    ]);
    return { rows: rows.map(toView), total };
  }

  async lookup(
    organizationId: string,
    q: { search?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const select = { id: true, name: true, isOwner: true } as const;
    const where = named(organizationId, q.search);
    const [rows, total, pinned] = await Promise.all([
      db.organizationRole.findMany({
        where,
        select,
        orderBy: order(),
        skip: q.skip,
        take: q.take,
      }),
      db.organizationRole.count({ where }),
      q.skip === 0 && q.ids.length > 0
        ? db.organizationRole.findMany({ where: { organizationId, id: { in: q.ids } }, select })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((r) => r.id));
    return { rows: [...pinned, ...rows.filter((r) => !pinnedIds.has(r.id))], total };
  }

  async findById(organizationId: string, id: string, db: Db = this.prisma) {
    const row = await db.organizationRole.findFirst({
      where: { id, organizationId },
      include: withCount,
    });
    return row ? toView(row) : null;
  }

  findByName(organizationId: string, name: string, db: Db = this.prisma) {
    return db.organizationRole.findFirst({
      where: { organizationId, name: ignoringCase({ equals: name }) },
      select: { id: true },
    });
  }

  create(organizationId: string, data: RoleData, db: Db = this.prisma) {
    return db.organizationRole.create({ data: { ...data, organizationId }, select: { id: true } });
  }

  async update(organizationId: string, id: string, data: Partial<RoleData>, db: Db = this.prisma) {
    await db.organizationRole.updateMany({ where: { id, organizationId }, data });
  }

  async delete(organizationId: string, id: string, db: Db = this.prisma) {
    await db.organizationRole.deleteMany({ where: { id, organizationId } });
  }

  async clearDefault(organizationId: string, exceptId: string, db: Db = this.prisma) {
    await db.organizationRole.updateMany({
      where: { organizationId, isDefault: true, id: { not: exceptId } },
      data: { isDefault: false },
    });
  }
}
