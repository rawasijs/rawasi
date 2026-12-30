import { Injectable } from '@nestjs/common';
import type { OrganizationAccessRecord } from '@rawasi/nest-organizations';
import type { Prisma } from '../../generated/prisma';
import { heldKeys } from '../../common/authority';
import { textList } from '../../database/engine';
import { lockOrganization } from '../../database/organization-lock';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  IOrganizationsRepository,
  MembershipRecord,
  NewOrganization,
  NewOrganizationRole,
  OrganizationChanges,
  OrganizationView,
  OwnerContact,
} from './interfaces/organizations.repository.interface';

const withCount = { _count: { select: { members: true } } } as const;
type OrganizationRow = Prisma.OrganizationGetPayload<{ include: typeof withCount }>;
const toView = ({
  _count,
  searchText: _searchText,
  soundText: _soundText,
  ...o
}: OrganizationRow): OrganizationView => ({
  ...o,
  membersCount: _count.members,
});

@Injectable()
export class OrganizationsRepository implements IOrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(userId: string, organizationId: string): Promise<OrganizationAccessRecord> {
    const row = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        isActive: true,
        members: {
          where: { userId },
          select: {
            roleId: true,
            grantedPermissions: true,
            deniedPermissions: true,
            role: { select: { isOwner: true, permissions: true } },
          },
        },
      },
    });
    if (!row) return { organization: null, member: null };
    const member = row.members[0];
    return {
      organization: { id: row.id, active: row.isActive },
      member: member
        ? {
            roleId: member.roleId,
            isOwner: member.role.isOwner,
            permissions: heldKeys({
              role: textList(member.role.permissions),
              granted: textList(member.grantedPermissions),
              denied: textList(member.deniedPermissions),
            }),
          }
        : null,
    };
  }

  async create(
    data: NewOrganization,
    roles: NewOrganizationRole[],
    ownerId: string | null,
    db: Db = this.prisma,
  ) {
    const organization = await db.organization.create({
      data: { ...data, roles: { create: roles } },
      select: { id: true, roles: { where: { isOwner: true }, select: { id: true } } },
    });
    const ownerRoleId = organization.roles[0]!.id;
    if (ownerId)
      await db.membership.create({
        data: { organizationId: organization.id, userId: ownerId, roleId: ownerRoleId },
      });
    return { id: organization.id, ownerRoleId };
  }

  async findById(id: string, db: Db = this.prisma) {
    const row = await db.organization.findUnique({ where: { id }, include: withCount });
    return row ? toView(row) : null;
  }

  async update(id: string, data: OrganizationChanges, db: Db = this.prisma) {
    return toView(await db.organization.update({ where: { id }, data, include: withCount }));
  }

  async findMembership(
    organizationId: string,
    userId: string,
    db: Db = this.prisma,
  ): Promise<MembershipRecord | null> {
    const m = await db.membership.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { id: true, userId: true, roleId: true, role: { select: { isOwner: true } } },
    });
    return m ? { id: m.id, userId: m.userId, roleId: m.roleId, isOwner: m.role.isOwner } : null;
  }

  countOwners(organizationId: string, db: Db = this.prisma) {
    return db.membership.count({ where: { organizationId, role: { isOwner: true } } });
  }

  lock(organizationId: string, db: Db) {
    return lockOrganization(db, organizationId);
  }

  async deleteMembership(id: string, db: Db = this.prisma) {
    await db.membership.delete({ where: { id } });
  }

  async owners(organizationId: string, db: Db = this.prisma): Promise<OwnerContact[]> {
    const rows = await db.membership.findMany({
      where: { organizationId, role: { isOwner: true }, user: { isActive: true } },
      select: {
        user: { select: { id: true, name: true, email: true, mobile: true, locale: true } },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => r.user);
  }
}
