import type { DataSource, EntityManager } from 'typeorm';
import type { OrganizationAccessRecord, OrganizationResolver } from '@rawasi/nest-organizations';
import { MembershipEntity, OrganizationEntity, OrganizationRoleEntity } from '../entities';

/** A new organization: its roles (from `defaultOrganizationRoles`) and its first owner. */
export interface NewOrganization {
  name: string;
  ownerId: string;
  roles: { name: string; permissions: string[]; isOwner: boolean; isDefault: boolean }[];
}

/**
 * Implements `@rawasi/nest-organizations`' resolver: an organization and one person's membership
 * in it, in one query. `create` makes an organization with its roles and its owner in one
 * transaction (the one it is given, or its own).
 */
export class TypeOrmOrganizationResolver implements OrganizationResolver {
  constructor(private readonly ds: DataSource) {}

  async resolve(userId: string, organizationId: string): Promise<OrganizationAccessRecord> {
    const rows: {
      id: string;
      is_active: boolean;
      role_id: string | null;
      is_owner: boolean | null;
      permissions: string[] | null;
    }[] = await this.ds.query(
      `SELECT o.id, o.is_active, m.role_id, r.is_owner, r.permissions
         FROM organizations o
         LEFT JOIN memberships m ON m.organization_id = o.id AND m.user_id = $2
         LEFT JOIN organization_roles r ON r.id = m.role_id
        WHERE o.id = $1`,
      [organizationId, userId],
    );
    const row = rows[0];
    if (!row) return { organization: null, member: null };
    return {
      organization: { id: row.id, active: row.is_active },
      member: row.role_id
        ? {
            roleId: row.role_id,
            isOwner: row.is_owner === true,
            permissions: row.permissions ?? [],
          }
        : null,
    };
  }

  async create(
    input: NewOrganization,
    manager?: EntityManager,
  ): Promise<{ id: string; ownerRoleId: string }> {
    if (!manager) return this.ds.transaction((em) => this.create(input, em));
    if (input.roles.filter((r) => r.isOwner).length !== 1)
      throw new Error('An organization starts with exactly one owners’ role');
    const organization = await manager.save(
      manager.create(OrganizationEntity, { name: input.name }),
    );
    let ownerRoleId = '';
    for (const { name, permissions, isOwner, isDefault } of input.roles) {
      const role = await manager.save(
        manager.create(OrganizationRoleEntity, {
          organizationId: organization.id,
          name,
          permissions,
          isOwner,
          isDefault,
        }),
      );
      if (isOwner) ownerRoleId = role.id;
    }
    await manager.insert(MembershipEntity, {
      organizationId: organization.id,
      userId: input.ownerId,
      roleId: ownerRoleId,
    });
    return { id: organization.id, ownerRoleId };
  }
}
