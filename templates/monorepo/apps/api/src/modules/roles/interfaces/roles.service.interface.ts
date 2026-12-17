import type { Paginated } from '@rawasi/shared';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { OrganizationContext } from '@rawasi/nest-organizations';
import type {
  CreateRoleDto,
  RoleLookupDto,
  RolePermissionGroupDto,
  RoleResponseDto,
  UpdateRoleDto,
} from '../dto/role.dto';

export const ROLES_SERVICE = Symbol('ROLES_SERVICE');

/** The roles of the organization a request acts in, which its own people edit. */
export interface IRolesService {
  list(
    organizationId: string,
    q: ListQuery<SearchPaginationQueryDto>,
  ): Promise<Paginated<RoleResponseDto>>;
  lookup(organizationId: string, q: ListQuery<LookupQueryDto>): Promise<Paginated<RoleLookupDto>>;
  get(organizationId: string, id: string): Promise<RoleResponseDto>;
  create(organization: OrganizationContext, dto: CreateRoleDto): Promise<RoleResponseDto>;
  update(
    organization: OrganizationContext,
    id: string,
    dto: UpdateRoleDto,
  ): Promise<RoleResponseDto>;
  remove(organizationId: string, id: string): Promise<void>;
  /** The keys a role in an organization may hold, grouped by resource, for the role editor. */
  permissionCatalog(): RolePermissionGroupDto[];
}
