import type { OrganizationAccessRecord, OrganizationResolver } from '@rawasi/nest-organizations';
import type { Db } from './db';

/** A new organization: its roles (from `defaultOrganizationRoles`) and its first owner. */
export interface NewOrganization {
  name: string;
  ownerId: string;
  roles: { name: string; permissions: string[]; isOwner: boolean; isDefault: boolean }[];
}

/**
 * Implements `@rawasi/nest-organizations`' resolver: an organization and one person's membership
 * in it, in one read. `create` makes an organization with its roles and its owner, in the
 * transaction it is given (`prisma.$transaction((tx) => organizations.create(input, tx))`).
 */
export class PrismaOrganizationResolver implements OrganizationResolver {
  constructor(private readonly db: Db) {}

  async resolve(userId: string, organizationId: string): Promise<OrganizationAccessRecord> {
    const row = await this.db.organizationRow.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        isActive: true,
        members: {
          where: { userId },
          select: { roleId: true, role: { select: { isOwner: true, permissions: true } } },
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
            permissions: member.role.permissions,
          }
        : null,
    };
  }

  async create(
    input: NewOrganization,
    db: Db = this.db,
  ): Promise<{ id: string; ownerRoleId: string }> {
    if ('$transaction' in db) return db.$transaction((tx) => this.create(input, tx));
    if (input.roles.filter((r) => r.isOwner).length !== 1)
      throw new Error('An organization starts with exactly one owners’ role');
    const organization = await db.organizationRow.create({
      data: {
        name: input.name,
        roles: {
          create: input.roles.map(({ name, permissions, isOwner, isDefault }) => ({
            name,
            permissions,
            isOwner,
            isDefault,
          })),
        },
      },
      select: { id: true, roles: { where: { isOwner: true }, select: { id: true } } },
    });
    const ownerRoleId = organization.roles[0]!.id;
    await db.membershipRow.create({
      data: { organizationId: organization.id, userId: input.ownerId, roleId: ownerRoleId },
    });
    return { id: organization.id, ownerRoleId };
  }
}
