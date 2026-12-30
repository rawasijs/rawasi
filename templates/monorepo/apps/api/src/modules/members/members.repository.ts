import { Injectable } from '@nestjs/common';
import { mobileSearchDigits } from '@rawasi/shared';
import type { Prisma } from '../../generated/prisma';
import { byName, textList } from '../../database/engine';
import { nameSearch } from '../../database/name-search';
import { lockOrganization } from '../../database/organization-lock';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  IMembersRepository,
  MemberRole,
  MemberView,
} from './interfaces/members.repository.interface';

const include = {
  user: { select: { name: true, email: true, mobile: true, isActive: true } },
  role: { select: { id: true, name: true, isOwner: true } },
  teams: {
    select: { isLead: true, team: { select: { id: true, name: true } } },
    orderBy: { team: { name: 'asc' } },
  },
} as const satisfies Prisma.MembershipInclude;
type MemberRow = Prisma.MembershipGetPayload<{ include: typeof include }>;

const toView = (m: MemberRow): MemberView => ({
  id: m.id,
  userId: m.userId,
  name: m.user.name,
  email: m.user.email,
  mobile: m.user.mobile,
  isActive: m.user.isActive,
  role: m.role,
  ownPermissions: textList(m.grantedPermissions).length + textList(m.deniedPermissions).length,
  teams: m.teams.map((t) => ({ id: t.team.id, name: t.team.name, isLead: t.isLead })),
  joinedAt: m.createdAt,
});

const searchWhere = (search?: string): Prisma.MembershipWhereInput => {
  if (!search) return {};
  const digits = mobileSearchDigits(search);
  return {
    user: {
      OR: [...nameSearch(search), ...(digits ? [{ mobile: { contains: digits } }] : [])],
    },
  };
};

@Injectable()
export class MembersRepository implements IMembersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    organizationId: string,
    q: { search?: string; roleId?: string; teamId?: string; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const where: Prisma.MembershipWhereInput = {
      organizationId,
      ...searchWhere(q.search),
      ...(q.roleId ? { roleId: q.roleId } : {}),
      ...(q.teamId ? { teams: { some: { teamId: q.teamId } } } : {}),
    };
    const [rows, total] = await Promise.all([
      db.membership.findMany({
        where,
        include,
        orderBy: [...byName().map((user) => ({ user })), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.membership.count({ where }),
    ]);
    return { rows: rows.map(toView), total };
  }

  async lookup(
    organizationId: string,
    q: { search?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const select = { user: { select: { id: true, name: true, email: true } } } as const;
    const where: Prisma.MembershipWhereInput = {
      organizationId,
      user: { isActive: true },
      ...searchWhere(q.search),
    };
    const [rows, total, pinned] = await Promise.all([
      db.membership.findMany({
        where,
        select,
        orderBy: [...byName().map((user) => ({ user })), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.membership.count({ where }),
      q.skip === 0 && q.ids.length > 0
        ? db.membership.findMany({ where: { organizationId, userId: { in: q.ids } }, select })
        : Promise.resolve([]),
    ]);
    const people = (list: typeof rows) => list.map((r) => r.user);
    const pinnedIds = new Set(pinned.map((r) => r.user.id));
    return {
      rows: [...people(pinned), ...people(rows).filter((u) => !pinnedIds.has(u.id))],
      total,
    };
  }

  async findById(organizationId: string, id: string, db: Db = this.prisma) {
    const row = await db.membership.findFirst({ where: { id, organizationId }, include });
    return row ? toView(row) : null;
  }

  async findRole(
    organizationId: string,
    roleId: string,
    db: Db = this.prisma,
  ): Promise<MemberRole | null> {
    const role = await db.organizationRole.findFirst({
      where: { id: roleId, organizationId },
      select: { id: true, name: true, isOwner: true, permissions: true },
    });
    return role ? { ...role, permissions: textList(role.permissions) } : null;
  }

  async findAccess(organizationId: string, id: string, db: Db = this.prisma) {
    const m = await db.membership.findFirst({
      where: { id, organizationId },
      select: {
        userId: true,
        role: { select: { id: true, name: true, isOwner: true, permissions: true } },
        grantedPermissions: true,
        deniedPermissions: true,
      },
    });
    return (
      m && {
        userId: m.userId,
        role: { ...m.role, permissions: textList(m.role.permissions) },
        granted: textList(m.grantedPermissions),
        denied: textList(m.deniedPermissions),
      }
    );
  }

  async setAccess(
    organizationId: string,
    id: string,
    data: { roleId: string; granted: string[]; denied: string[] },
    db: Db,
  ) {
    await db.membership.updateMany({
      where: { id, organizationId },
      data: {
        roleId: data.roleId,
        grantedPermissions: data.granted,
        deniedPermissions: data.denied,
      },
    });
  }

  countOwners(organizationId: string, db: Db = this.prisma) {
    return db.membership.count({ where: { organizationId, role: { isOwner: true } } });
  }

  lock(organizationId: string, db: Db) {
    return lockOrganization(db, organizationId);
  }

  async setRole(organizationId: string, id: string, roleId: string, db: Db = this.prisma) {
    await db.membership.updateMany({ where: { id, organizationId }, data: { roleId } });
  }

  async delete(organizationId: string, id: string, db: Db = this.prisma) {
    await db.membership.deleteMany({ where: { id, organizationId } });
  }
}
