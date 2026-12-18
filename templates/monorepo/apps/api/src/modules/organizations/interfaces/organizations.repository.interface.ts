import type { OrganizationResolver } from '@rawasi/nest-organizations';
import type { Db } from '../../../database/prisma.service';

export const ORGANIZATIONS_REPOSITORY = Symbol('ORGANIZATIONS_REPOSITORY');

export interface OrganizationView {
  id: string;
  name: string;
  locale: string;
  crNumber: string | null;
  vatNumber: string | null;
  isActive: boolean;
  membersCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewOrganization {
  name: string;
  locale: string;
  crNumber?: string | null;
  vatNumber?: string | null;
}

export type OrganizationChanges = Partial<NewOrganization> & { isActive?: boolean };

/** A role a new organization starts with (`defaultOrganizationRoles`). */
export interface NewOrganizationRole {
  name: string;
  permissions: string[];
  isOwner: boolean;
  isDefault: boolean;
}

/** Someone's place in an organization. */
export interface MembershipRecord {
  id: string;
  userId: string;
  roleId: string;
  isOwner: boolean;
}

/** Where emails about an organization go: its owners. */
export interface OwnerContact {
  /** The person's account: in-app notifications go to it. */
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  locale: string;
}

/**
 * Organizations and their memberships, and `@rawasi/nest-organizations`' resolver: who may act
 * where is read from here on every request that acts in an organization.
 */
export interface IOrganizationsRepository extends OrganizationResolver {
  /** A new organization with its roles, and its first owner (`ownerId`), in one write. */
  create(
    data: NewOrganization,
    roles: NewOrganizationRole[],
    ownerId: string | null,
    db?: Db,
  ): Promise<{ id: string; ownerRoleId: string }>;
  findById(id: string, db?: Db): Promise<OrganizationView | null>;
  update(id: string, data: OrganizationChanges, db?: Db): Promise<OrganizationView>;
  findMembership(organizationId: string, userId: string, db?: Db): Promise<MembershipRecord | null>;
  countOwners(organizationId: string, db?: Db): Promise<number>;
  /**
   * Holds the organization's row until the transaction ends: changes to its owners wait for one
   * another, so two at once cannot leave it with none.
   */
  lock(organizationId: string, db: Db): Promise<void>;
  deleteMembership(id: string, db?: Db): Promise<void>;
  owners(organizationId: string, db?: Db): Promise<OwnerContact[]>;
}
