import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { paginated, permissionKey } from '@rawasi/shared';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { PERMISSION_CATALOG, PERMISSION_KEYS, PLATFORM_KEYS } from '../../../common/permissions';
import { isUniqueViolation } from '../../../database/prisma-errors';
import type { CreateStaffRoleDto } from './dto/create-staff-role.dto';
import type { PermissionResourceDto, StaffRoleResponseDto } from './dto/staff-role-response.dto';
import type { UpdateStaffRoleDto } from './dto/update-staff-role.dto';
import {
  STAFF_ROLES_REPOSITORY,
  type IStaffRolesRepository,
  type StaffRoleData,
} from './interfaces/staff-roles.repository.interface';
import type { IStaffRolesService } from './interfaces/staff-roles.service.interface';

/**
 * The roles of the app's own staff (`users.roleId`): any key of the catalog. Platform keys open
 * the staff's pages.
 * rawasi:feature organizations
 * Organization keys count in every organization (support sees all of them).
 * rawasi:end organizations
 */
@Injectable()
export class StaffRolesService implements IStaffRolesService {
  constructor(@Inject(STAFF_ROLES_REPOSITORY) private readonly roles: IStaffRolesRepository) {}

  async list(q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.roles.findPage({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<StaffRoleResponseDto>(rows, total, q.page, q.limit);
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

  async get(id: string): Promise<StaffRoleResponseDto> {
    const role = await this.roles.findById(id);
    if (!role) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Role not found');
    return role;
  }

  async create(dto: CreateStaffRoleDto): Promise<StaffRoleResponseDto> {
    const data: StaffRoleData = {
      name: dto.name,
      description: dto.description ?? null,
      permissions: this.checkedPermissions(dto.permissions),
    };
    await this.assertNameFree(dto.name, null);
    const created = await this.write(() => this.roles.create(data));
    return this.get(created.id);
  }

  async update(id: string, dto: UpdateStaffRoleDto): Promise<StaffRoleResponseDto> {
    await this.get(id);
    if (dto.name !== undefined) await this.assertNameFree(dto.name, id);
    await this.write(() =>
      this.roles.update(id, {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.permissions !== undefined
          ? { permissions: this.checkedPermissions(dto.permissions) }
          : {}),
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
        'Staff still hold this role',
        {
          meta: { usersCount: role.usersCount },
        },
      );
    await this.roles.delete(id);
  }

  permissionCatalog(): PermissionResourceDto[] {
    const platform = new Set(PLATFORM_KEYS);
    return PERMISSION_CATALOG.map((r) => {
      const keys = r.actions.map((a) => permissionKey(r.resource, a));
      return {
        resource: r.resource,
        label: r.label,
        keys,
        platform: keys.every((k) => platform.has(k)),
      };
    });
  }

  private checkedPermissions(keys: string[]): string[] {
    const known = new Set(PERMISSION_KEYS);
    const unknown = keys.filter((k) => !known.has(k));
    if (unknown.length > 0)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.UNKNOWN_PERMISSION,
        'Unknown permission',
        { field: 'permissions', meta: { unknown } },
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
