import type { Paginated } from '@rawasi/shared';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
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
  lookup(q: ListQuery<LookupQueryDto>): Promise<Paginated<StaffRoleLookupDto>>;
  get(id: string): Promise<StaffRoleResponseDto>;
  create(dto: CreateStaffRoleDto): Promise<StaffRoleResponseDto>;
  update(id: string, dto: UpdateStaffRoleDto): Promise<StaffRoleResponseDto>;
  remove(id: string): Promise<void>;
  permissionCatalog(): PermissionResourceDto[];
}
