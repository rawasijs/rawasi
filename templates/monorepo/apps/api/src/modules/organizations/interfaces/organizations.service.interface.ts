// rawasi:feature billing
import type { PaymentCustomer } from '@rawasi/payments';
// rawasi:end billing
import type { Db } from '../../../database/prisma.service';
import type {
  CreateOrganizationDto,
  MyOrganizationDto,
  OrganizationResponseDto,
  UpdateOrganizationDto,
} from '../dto/organization.dto';
import type { OwnerContact } from './organizations.repository.interface';

export const ORGANIZATIONS_SERVICE = Symbol('ORGANIZATIONS_SERVICE');

export interface IOrganizationsService {
  /** The organization a request acts in. */
  get(organizationId: string): Promise<OrganizationResponseDto>;
  update(organizationId: string, dto: UpdateOrganizationDto): Promise<OrganizationResponseDto>;
  /**
   * A new organization with the roles every one starts with (in its language), and its first
   * owner; `ownerId` null leaves it to an invitation. Inside `db`'s transaction when given.
   */
  create(
    dto: CreateOrganizationDto,
    ownerId: string | null,
    db?: Db,
  ): Promise<{ id: string; ownerRoleId: string }>;
  /** A signed-in person makes an organization of their own (`SIGN_UP=open`). */
  createMine(userId: string, dto: CreateOrganizationDto): Promise<MyOrganizationDto>;
  /** A person leaves an organization; its last owner cannot. */
  leave(userId: string, organizationId: string): Promise<void>;
  /** Its owners, for its emails. */
  owners(organizationId: string): Promise<OwnerContact[]>;
  // rawasi:feature billing
  /** Who pays for it, as a payment gateway asks: its name, and its first owner's email and mobile. */
  payer(organizationId: string): Promise<PaymentCustomer | undefined>;
  // rawasi:end billing
}
