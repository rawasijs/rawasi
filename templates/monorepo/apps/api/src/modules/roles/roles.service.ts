import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { paginated, permissionKey } from '@rawasi/shared';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { PERMISSION_CATALOG, PERMISSION_KEYS } from '../../common/permissions';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import type { CreateRoleDto } from './dto/create-role.dto';
import type { PermissionResourceDto, RoleResponseDto } from './dto/role-response.dto';
import type { UpdateRoleDto } from './dto/update-role.dto';
import {
  ROLES_REPOSITORY,
  type IRolesRepository,
  type RoleData,
} from './interfaces/roles.repository.interface';
import type { IRolesService } from './interfaces/roles.service.interface';

@Injectable()
export class RolesService implements IRolesService {
  constructor(
    @Inject(ROLES_REPOSITORY) private readonly roles: IRolesRepository,
    private readonly prisma: PrismaService,
  ) {}

  async list(q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.roles.findPage({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<RoleResponseDto>(rows, total, q.page, q.limit);
  }

  async lookup(q: ListQuery<LookupQueryDto>) {
    const { rows, total } = await this.roles.lookup({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(id: string): Promise<RoleResponseDto> {
    const role = await this.roles.findById(id);
    if (!role) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Role not found');
    return role;
  }

  async create(dto: CreateRoleDto): Promise<RoleResponseDto> {
    const data: RoleData = {
      name: dto.name,
      description: dto.description ?? null,
      permissions: this.checkedPermissions(dto.permissions),
      isDefault: dto.isDefault ?? false,
    };
    await this.assertNameFree(dto.name, null);
    const created = await this.write(() =>
      this.prisma.$transaction(async (tx) => {
        const role = await this.roles.create(data, tx);
        if (role.isDefault) await this.roles.clearDefault(role.id, tx);
        return role;
      }),
    );
    return this.get(created.id);
  }

  async update(id: string, dto: UpdateRoleDto): Promise<RoleResponseDto> {
    await this.get(id);
    if (dto.name !== undefined) await this.assertNameFree(dto.name, id);
    const data: Partial<RoleData> = {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.permissions !== undefined
        ? { permissions: this.checkedPermissions(dto.permissions) }
        : {}),
      ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
    };
    await this.write(() =>
      this.prisma.$transaction(async (tx) => {
        const role = await this.roles.update(id, data, tx);
        if (role.isDefault) await this.roles.clearDefault(id, tx);
      }),
    );
    return this.get(id);
  }

  async remove(id: string): Promise<void> {
    const role = await this.get(id);
    if (role.usersCount > 0)
      throw AppError.of(
        HttpStatus.CONFLICT,
        ERROR_CODES.ROLE_IN_USE,
        'People still hold this role',
        {
          meta: { usersCount: role.usersCount },
        },
      );
    await this.roles.delete(id);
  }

  permissionCatalog(): PermissionResourceDto[] {
    return PERMISSION_CATALOG.map((r) => ({
      resource: r.resource,
      label: r.label,
      keys: r.actions.map((a) => permissionKey(r.resource, a)),
    }));
  }

  private checkedPermissions(keys: string[]): string[] {
    const known = new Set(PERMISSION_KEYS);
    const unknown = keys.filter((k) => !known.has(k));
    if (unknown.length > 0)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.UNKNOWN_PERMISSION,
        'Unknown permission',
        {
          field: 'permissions',
          meta: { unknown },
        },
      );
    return [...new Set(keys)].sort();
  }

  private async assertNameFree(name: string, exceptId: string | null): Promise<void> {
    const other = await this.roles.findByName(name);
    if (other && other.id !== exceptId) throw this.nameTaken();
  }

  private nameTaken() {
    return AppError.conflict(ERROR_CODES.ROLE_NAME_TAKEN, 'A role with this name exists', 'name');
  }

  private async write<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (isUniqueViolation(e)) throw this.nameTaken();
      throw e;
    }
  }
}
