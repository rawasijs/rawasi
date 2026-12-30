import { Injectable } from '@nestjs/common';
import { mobileSearchDigits } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { byName, textList } from '../../../database/engine';
import { nameSearch } from '../../../database/name-search';
import { PrismaService, type Db } from '../../../database/prisma.service';
import {
  USER_INCLUDE as include,
  type AccessChanges,
  type IUsersRepository,
  type NewUser,
  type UserChanges,
  type UserFilter,
  type UserRow,
  type UserView,
} from './interfaces/users.repository.interface';

const toView = (u: UserRow): UserView => ({
  id: u.id,
  email: u.email,
  name: u.name,
  isActive: u.isActive,
  isAdmin: u.isAdmin,
  locale: u.locale,
  mobile: u.mobile,
  twoFactor: !!u.totpEnabledAt,
  staffRole: u.role,
  ownPermissions: textList(u.grantedPermissions).length + textList(u.deniedPermissions).length,
  // rawasi:feature organizations
  organizations: u.memberships.map((m) => ({
    id: m.organization.id,
    name: m.organization.name,
    role: m.role.name,
    isOwner: m.role.isOwner,
  })),
  // rawasi:end organizations
  lastLoginAt: u.lastLoginAt,
  createdAt: u.createdAt,
  updatedAt: u.updatedAt,
});

const roleKeys = { id: true, name: true, permissions: true } as const;
const toRole = (r: Prisma.RoleGetPayload<{ select: typeof roleKeys }>) => ({
  ...r,
  permissions: textList(r.permissions),
});

const searchWhere = (search?: string): Prisma.UserWhereInput => {
  if (!search) return {};
  const digits = mobileSearchDigits(search);
  return {
    OR: [...nameSearch(search), ...(digits ? [{ mobile: { contains: digits } }] : [])],
  };
};

@Injectable()
export class UsersRepository implements IUsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: UserFilter, db: Db = this.prisma) {
    const where: Prisma.UserWhereInput = {
      ...searchWhere(q.search),
      ...(q.staffRoleId ? { roleId: q.staffRoleId } : {}),
      ...(q.isActive !== undefined ? { isActive: q.isActive } : {}),
    };
    const [rows, total] = await Promise.all([
      db.user.findMany({
        where,
        include,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.user.count({ where }),
    ]);
    return { rows: rows.map(toView), total };
  }

  async lookup(
    q: { search?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const select = { id: true, name: true, email: true } as const;
    const where = { ...searchWhere(q.search), isActive: true };
    const [rows, total, pinned] = await Promise.all([
      db.user.findMany({
        where,
        select,
        orderBy: [...byName(), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.user.count({ where }),
      q.skip === 0 && q.ids.length > 0
        ? db.user.findMany({ where: { id: { in: q.ids } }, select })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((u) => u.id));
    return { rows: [...pinned, ...rows.filter((u) => !pinnedIds.has(u.id))], total };
  }

  async findById(id: string, db: Db = this.prisma) {
    const u = await db.user.findUnique({ where: { id }, include });
    return u ? toView(u) : null;
  }

  async emailTaken(email: string, db: Db = this.prisma) {
    return (await db.user.count({ where: { email } })) > 0;
  }

  async mobileTaken(mobile: string, exceptId?: string, db: Db = this.prisma) {
    return (
      (await db.user.count({
        where: { mobile, ...(exceptId ? { id: { not: exceptId } } : {}) },
      })) > 0
    );
  }

  async findRole(roleId: string, db: Db = this.prisma) {
    const role = await db.role.findUnique({ where: { id: roleId }, select: roleKeys });
    return role && toRole(role);
  }

  async findAccess(id: string, db: Db = this.prisma) {
    const u = await db.user.findUnique({
      where: { id },
      select: {
        isAdmin: true,
        role: { select: roleKeys },
        grantedPermissions: true,
        deniedPermissions: true,
      },
    });
    return (
      u && {
        isAdmin: u.isAdmin,
        role: u.role && toRole(u.role),
        granted: textList(u.grantedPermissions),
        denied: textList(u.deniedPermissions),
      }
    );
  }

  async setAccess(id: string, data: AccessChanges, db: Db) {
    await db.user.update({
      where: { id },
      data: {
        isAdmin: data.isAdmin,
        roleId: data.roleId,
        grantedPermissions: data.granted,
        deniedPermissions: data.denied,
      },
    });
  }

  async otherAdmins(id: string, tx: Db) {
    // Read as it holds them: whoever waited for another change sees what it left.
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM users WHERE is_admin = TRUE AND is_active = TRUE ORDER BY id FOR UPDATE`;
    return rows.filter((u) => u.id !== id).length;
  }

  async create(data: NewUser, db: Db = this.prisma) {
    return toView(await db.user.create({ data, include }));
  }

  async update(id: string, data: UserChanges, db: Db = this.prisma) {
    return toView(await db.user.update({ where: { id }, data, include }));
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.user.delete({ where: { id } });
  }

  async revokeSessions(userId: string, at: Date, db: Db = this.prisma) {
    await db.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: at },
    });
    await db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: at } });
  }

  async turnOffTwoFactor(userId: string, db: Db = this.prisma) {
    await db.user.update({
      where: { id: userId },
      data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null },
    });
    await db.recoveryCode.deleteMany({ where: { userId } });
  }
}
