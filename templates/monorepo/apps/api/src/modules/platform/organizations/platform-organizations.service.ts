import { Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { ORGANIZATION_KEYS } from '../../../common/permissions';
import {
  INVITATIONS_SERVICE,
  type IInvitationsService,
} from '../../invitations/interfaces/invitations.service.interface';
import {
  ORGANIZATIONS_SERVICE,
  type IOrganizationsService,
} from '../../organizations/interfaces/organizations.service.interface';
import type {
  CreatePlatformOrganizationDto,
  FilterPlatformOrganizationDto,
  PlatformOrganizationDto,
  UpdatePlatformOrganizationDto,
} from './dto/platform-organization.dto';
import {
  PLATFORM_ORGANIZATIONS_REPOSITORY,
  type IPlatformOrganizationsRepository,
} from './interfaces/platform-organizations.repository.interface';
import type { IPlatformOrganizationsService } from './interfaces/platform-organizations.service.interface';

/**
 * Every organization, for the people who run the app. Taking one on makes it with the roles
 * every organization starts with; its first owner is added at once when their email signs in
 * already, and invited by email otherwise. Suspending one keeps its members out at once.
 */
@Injectable()
export class PlatformOrganizationsService implements IPlatformOrganizationsService {
  constructor(
    @Inject(PLATFORM_ORGANIZATIONS_REPOSITORY)
    private readonly organizations: IPlatformOrganizationsRepository,
    @Inject(ORGANIZATIONS_SERVICE) private readonly organization: IOrganizationsService,
    @Inject(INVITATIONS_SERVICE) private readonly invitations: IInvitationsService,
  ) {}

  async list(q: ListQuery<FilterPlatformOrganizationDto>) {
    const { rows, total } = await this.organizations.findPage({
      search: q.search,
      isActive: q.isActive,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(id: string): Promise<PlatformOrganizationDto> {
    const organization = await this.organizations.findById(id);
    if (!organization) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Organization not found');
    return organization;
  }

  async create(me: Principal, dto: CreatePlatformOrganizationDto) {
    const { ownerEmail, ...details } = dto;
    const account = await this.organizations.findAccount(ownerEmail);
    const { id, ownerRoleId } = await this.organization.create(details, account?.id ?? null);
    if (!account)
      // Invited as the people who run the app act in an organization: as no member.
      await this.invitations.invite(
        { id, roleId: null, isOwner: false, permissions: ORGANIZATION_KEYS },
        me,
        { email: ownerEmail, roleId: ownerRoleId, locale: dto.locale },
      );
    return this.get(id);
  }

  async update(id: string, dto: UpdatePlatformOrganizationDto) {
    await this.get(id);
    await this.organizations.update(id, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    });
    return this.get(id);
  }
}
