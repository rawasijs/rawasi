import type { Actor } from '../../../../common/authority';
import type { Paginated } from '@rawasi/shared';
import type { ListQuery, UuidLookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { CreateStaffRoleDto } from '../dto/create-staff-role.dto';
import type {
  PermissionResourceDto,
  StaffRoleLookupDto,
  StaffRoleResponseDto,
} from '../dto/staff-role-response.dto';
import type { UpdateStaffRoleDto } from '../dto/update-staff-role.dto';

export const STAFF_ROLES_SERVICE = Symbol('STAFF_ROLES_SERVICE');

export interface IStaffRolesService {
  list(q: ListQuery<SearchPaginationQueryDto>): Promise<Paginated<StaffRoleResponseDto>>;
  lookup(q: ListQuery<UuidLookupQueryDto>): Promise<Paginated<StaffRoleLookupDto>>;
  get(id: string): Promise<StaffRoleResponseDto>;
  /** `actor`: who is changing it (nobody gives, or takes, a key they do not hold). */
  create(dto: CreateStaffRoleDto, actor: Actor): Promise<StaffRoleResponseDto>;
  update(id: string, dto: UpdateStaffRoleDto, actor: Actor): Promise<StaffRoleResponseDto>;
  remove(id: string): Promise<void>;
  permissionCatalog(): PermissionResourceDto[];
}
