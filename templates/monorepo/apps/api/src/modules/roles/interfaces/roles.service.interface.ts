import type { Paginated } from '@rawasi/shared';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { CreateRoleDto } from '../dto/create-role.dto';
import type {
  PermissionResourceDto,
  RoleLookupDto,
  RoleResponseDto,
} from '../dto/role-response.dto';
import type { UpdateRoleDto } from '../dto/update-role.dto';

export const ROLES_SERVICE = Symbol('ROLES_SERVICE');

export interface IRolesService {
  list(q: ListQuery<SearchPaginationQueryDto>): Promise<Paginated<RoleResponseDto>>;
  lookup(q: ListQuery<LookupQueryDto>): Promise<Paginated<RoleLookupDto>>;
  get(id: string): Promise<RoleResponseDto>;
  create(dto: CreateRoleDto): Promise<RoleResponseDto>;
  update(id: string, dto: UpdateRoleDto): Promise<RoleResponseDto>;
  remove(id: string): Promise<void>;
  permissionCatalog(): PermissionResourceDto[];
}
