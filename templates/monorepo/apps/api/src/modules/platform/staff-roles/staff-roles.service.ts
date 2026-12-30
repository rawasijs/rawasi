import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { paginated, permissionKey } from '@rawasi/shared';
import type { ListQuery, UuidLookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { assertHolds, changedKeys, checkedKeys, type Actor } from '../../../common/authority';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { CATALOG_BY_SECTION, PLATFORM_KEYS, sectionOf } from '../../../common/permissions';
import { isUniqueViolation } from '../../../database/prisma-errors';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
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
  constructor(
    @Inject(STAFF_ROLES_REPOSITORY) private readonly roles: IStaffRolesRepository,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async list(q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.roles.findPage({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<StaffRoleResponseDto>(rows, total, q.page, q.limit);
  }

  async lookup(q: ListQuery<UuidLookupQueryDto>) {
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

  async create(dto: CreateStaffRoleDto, actor: Actor): Promise<StaffRoleResponseDto> {
    const data: StaffRoleData = {
      name: dto.name,
      description: dto.description ?? null,
      permissions: checkedKeys(dto.permissions, 'permissions'),
    };
    assertHolds(actor, data.permissions, 'permissions');
    await this.assertNameFree(dto.name, null);
    const created = await this.write(() => this.roles.create(data));
    const role = await this.get(created.id);
    // rawasi:feature audit
    await this.log('created', null, role);
    // rawasi:end audit
    return role;
  }

  async update(id: string, dto: UpdateStaffRoleDto, actor: Actor): Promise<StaffRoleResponseDto> {
    const before = await this.get(id);
    const permissions =
      dto.permissions !== undefined ? checkedKeys(dto.permissions, 'permissions') : undefined;
    if (permissions) await this.assertMayChange(before, permissions, actor);
    if (dto.name !== undefined) await this.assertNameFree(dto.name, id);
    await this.write(() =>
      this.roles.update(id, {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(permissions ? { permissions } : {}),
      }),
    );
    const after = await this.get(id);
    // rawasi:feature audit
    await this.log('updated', before, after);
    // rawasi:end audit
    return after;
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
    // rawasi:feature audit
    await this.log('deleted', role, null);
    // rawasi:end audit
  }

  permissionCatalog(): PermissionResourceDto[] {
    const platform = new Set(PLATFORM_KEYS);
    return CATALOG_BY_SECTION.map((r) => {
      const keys = r.actions.map((a) => permissionKey(r.resource, a));
      return {
        resource: r.resource,
        label: r.label,
        section: { key: sectionOf(r.resource).key, label: sectionOf(r.resource).label },
        keys,
        platform: keys.every((k) => platform.has(k)),
      };
    });
  }

  // rawasi:feature audit

  private log(
    action: 'created' | 'updated' | 'deleted',
    before: StaffRoleResponseDto | null,
    after: StaffRoleResponseDto | null,
  ) {
    const role = (after ?? before)!;
    const own = ({ name, description, permissions }: StaffRoleResponseDto) => ({
      name,
      description,
      permissions,
    });
    return this.audit.record({
      entityType: 'roles',
      entityId: role.id,
      action,
      description: role.name,
      before: before && own(before),
      after: after && own(after),
    });
  }
  // rawasi:end audit

  /**
   * The keys added or taken are ones the actor holds, and the role is not their own: with that
   * they could lock themselves out (an administrator cannot be: they do not need a role).
   */
  private async assertMayChange(
    role: StaffRoleResponseDto,
    next: readonly string[],
    actor: Actor,
  ): Promise<void> {
    const changed = changedKeys(role.permissions, next);
    if (changed.length === 0) return;
    assertHolds(actor, changed, 'permissions');
    if (!actor.isAdmin && (await this.roles.isHeldBy(role.id, actor.userId)))
      throw AppError.of(
        HttpStatus.CONFLICT,
        ERROR_CODES.USER_SELF_CHANGE,
        'You cannot change what your own role may do',
      );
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
