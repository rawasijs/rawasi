import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  checkLeave,
  defaultOrganizationRoles,
  ORGANIZATION_ROLE_NAMES,
} from '@rawasi/nest-organizations';
// rawasi:feature billing
import type { PaymentCustomer } from '@rawasi/payments';
// rawasi:end billing
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { forMember, ORGANIZATION_KEYS } from '../../common/permissions';
import { ENV, type Env } from '../../config/env';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  CreateOrganizationDto,
  MyOrganizationDto,
  OrganizationResponseDto,
  UpdateOrganizationDto,
} from './dto/organization.dto';
import {
  ORGANIZATIONS_REPOSITORY,
  type IOrganizationsRepository,
} from './interfaces/organizations.repository.interface';
import type { IOrganizationsService } from './interfaces/organizations.service.interface';

const notFound = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'Organization not found');

@Injectable()
export class OrganizationsService implements IOrganizationsService {
  constructor(
    @Inject(ORGANIZATIONS_REPOSITORY) private readonly organizations: IOrganizationsRepository,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async get(organizationId: string): Promise<OrganizationResponseDto> {
    const organization = await this.organizations.findById(organizationId);
    if (!organization) throw notFound();
    return organization;
  }

  async update(organizationId: string, dto: UpdateOrganizationDto) {
    await this.get(organizationId);
    return this.organizations.update(organizationId, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.locale !== undefined ? { locale: dto.locale } : {}),
      ...(dto.crNumber !== undefined ? { crNumber: dto.crNumber } : {}),
      ...(dto.vatNumber !== undefined ? { vatNumber: dto.vatNumber } : {}),
    });
  }

  create(dto: CreateOrganizationDto, ownerId: string | null, db?: Db) {
    const locale = dto.locale ?? 'ar';
    const roles = defaultOrganizationRoles(ORGANIZATION_KEYS, {
      memberKeys: forMember,
      names: ORGANIZATION_ROLE_NAMES[locale],
    }).map(({ name, permissions, isOwner, isDefault }) => ({
      name,
      permissions,
      isOwner,
      isDefault,
    }));
    const data = {
      name: dto.name,
      locale,
      crNumber: dto.crNumber ?? null,
      vatNumber: dto.vatNumber ?? null,
    };
    return db
      ? this.organizations.create(data, roles, ownerId, db)
      : this.prisma.$transaction((tx) => this.organizations.create(data, roles, ownerId, tx));
  }

  async createMine(userId: string, dto: CreateOrganizationDto): Promise<MyOrganizationDto> {
    if (this.env.SIGN_UP !== 'open')
      throw AppError.of(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.SIGN_UP_CLOSED,
        'Organizations are added by the people who run the app',
      );
    const { id, ownerRoleId } = await this.create(dto, userId);
    return {
      id,
      name: dto.name,
      isActive: true,
      role: {
        id: ownerRoleId,
        name: ORGANIZATION_ROLE_NAMES[dto.locale ?? 'ar'].owner,
        isOwner: true,
      },
      permissions: [...ORGANIZATION_KEYS],
    };
  }

  async leave(userId: string, organizationId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.organizations.lock(organizationId, tx);
      const membership = await this.organizations.findMembership(organizationId, userId, tx);
      if (!membership)
        throw AppError.notFound(
          ERROR_CODES.ORGANIZATION_NOT_MEMBER,
          'You are not a member of this organization',
        );
      checkLeave({
        member: membership,
        owners: await this.organizations.countOwners(organizationId, tx),
      });
      await this.organizations.deleteMembership(membership.id, tx);
    });
  }

  owners(organizationId: string) {
    return this.organizations.owners(organizationId);
  }
  // rawasi:feature billing

  async payer(organizationId: string): Promise<PaymentCustomer | undefined> {
    const organization = await this.organizations.findById(organizationId);
    if (!organization) return undefined;
    const [owner] = await this.organizations.owners(organizationId);
    return {
      givenName: organization.name,
      ...(owner ? { email: owner.email } : {}),
      ...(owner?.mobile ? { phone: owner.mobile } : {}),
    };
  }
  // rawasi:end billing
}
