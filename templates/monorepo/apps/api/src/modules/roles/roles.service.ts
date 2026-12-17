import { Inject, Injectable } from '@nestjs/common';
import {
  checkGrantable,
  checkRoleChangeable,
  checkRoleDeletable,
  cleanRoleKeys,
  type OrganizationContext,
} from '@rawasi/nest-organizations';
import { paginated, permissionKey } from '@rawasi/shared';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ORGANIZATION_KEYS, PERMISSION_CATALOG } from '../../common/permissions';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import type {
  CreateRoleDto,
  RolePermissionGroupDto,
  RoleResponseDto,
  UpdateRoleDto,
} from './dto/role.dto';
import {
  ROLES_REPOSITORY,
  type IRolesRepository,
  type RoleView,
} from './interfaces/roles.repository.interface';
import type { IRolesService } from './interfaces/roles.service.interface';

/**
 * An organization's own roles. Organization keys only; nobody gives a role a key they do not
 * hold; the owners' role (every key, always) is never changed; one role is the default for
 * invitations, and a role members hold is not deleted.
 */
@Injectable()
export class RolesService implements IRolesService {
  constructor(
    @Inject(ROLES_REPOSITORY) private readonly roles: IRolesRepository,
    private readonly prisma: PrismaService,
  ) {}

  async list(organizationId: string, q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.roles.findPage(organizationId, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows.map(shown), total, q.page, q.limit);
  }

  async lookup(organizationId: string, q: ListQuery<LookupQueryDto>) {
    const { rows, total } = await this.roles.lookup(organizationId, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(organizationId: string, id: string): Promise<RoleResponseDto> {
    return shown(await this.find(organizationId, id));
  }

  async create(organization: OrganizationContext, dto: CreateRoleDto) {
    const permissions = cleanRoleKeys(dto.permissions, ORGANIZATION_KEYS);
    checkGrantable(permissions, organization.permissions);
    await this.assertNameFree(organization.id, dto.name, null);
    const created = await this.write(() =>
      this.prisma.$transaction(async (tx) => {
        const role = await this.roles.create(
          organization.id,
          {
            name: dto.name,
            description: dto.description ?? null,
            permissions,
            isDefault: dto.isDefault ?? false,
          },
          tx,
        );
        if (dto.isDefault) await this.roles.clearDefault(organization.id, role.id, tx);
        return role;
      }),
    );
    return this.get(organization.id, created.id);
  }

  async update(organization: OrganizationContext, id: string, dto: UpdateRoleDto) {
    const role = await this.find(organization.id, id);
    checkRoleChangeable(role);
    const permissions =
      dto.permissions !== undefined ? cleanRoleKeys(dto.permissions, ORGANIZATION_KEYS) : undefined;
    // Only what is added must be the editor's own: taking keys away is always allowed.
    if (permissions)
      checkGrantable(
        permissions.filter((k) => !role.permissions.includes(k)),
        organization.permissions,
      );
    if (dto.isDefault === false && role.isDefault)
      throw AppError.conflict(
        ERROR_CODES.ORGANIZATION_ROLE_PROTECTED,
        'Make another role the default instead',
      );
    if (dto.name !== undefined) await this.assertNameFree(organization.id, dto.name, id);
    await this.write(() =>
      this.prisma.$transaction(async (tx) => {
        await this.roles.update(
          organization.id,
          id,
          {
            ...(dto.name !== undefined ? { name: dto.name } : {}),
            ...(dto.description !== undefined ? { description: dto.description } : {}),
            ...(permissions ? { permissions } : {}),
            ...(dto.isDefault ? { isDefault: true } : {}),
          },
          tx,
        );
        if (dto.isDefault) await this.roles.clearDefault(organization.id, id, tx);
      }),
    );
    return this.get(organization.id, id);
  }

  async remove(organizationId: string, id: string): Promise<void> {
    const role = await this.find(organizationId, id);
    checkRoleDeletable(role, role.membersCount);
    await this.roles.delete(organizationId, id);
  }

  permissionCatalog(): RolePermissionGroupDto[] {
    const allowed = new Set(ORGANIZATION_KEYS);
    return PERMISSION_CATALOG.map((r) => ({
      resource: r.resource,
      label: r.label,
      keys: r.actions.map((a) => permissionKey(r.resource, a)).filter((k) => allowed.has(k)),
    })).filter((g) => g.keys.length > 0);
  }

  private async find(organizationId: string, id: string): Promise<RoleView> {
    const role = await this.roles.findById(organizationId, id);
    if (!role) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Role not found');
    return role;
  }

  private async assertNameFree(organizationId: string, name: string, exceptId: string | null) {
    const other = await this.roles.findByName(organizationId, name);
    if (other && other.id !== exceptId) throw nameTaken();
  }

  private async write<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (isUniqueViolation(e)) throw nameTaken();
      throw e;
    }
  }
}

const nameTaken = () =>
  AppError.conflict(ERROR_CODES.ROLE_NAME_TAKEN, 'A role with this name exists', 'name');

/** The owners' role shows every organization key, as it holds them. */
const shown = (role: RoleView): RoleResponseDto =>
  role.isOwner ? { ...role, permissions: [...ORGANIZATION_KEYS] } : role;
