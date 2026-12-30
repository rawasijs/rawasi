import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireAnyPermission, RequirePermissions } from '@rawasi/nest-auth';
import {
  ApiPaginatedResponse,
  SearchPaginationQueryDto,
  UuidLookupQueryDto,
} from '@rawasi/nest-common';
import {
  ActiveOrganization,
  OrganizationId,
  type OrganizationContext,
} from '@rawasi/nest-organizations';
import { PERMISSIONS } from '../../common/permissions';
import {
  CreateRoleDto,
  RoleLookupDto,
  RolePermissionGroupDto,
  RoleResponseDto,
  UpdateRoleDto,
} from './dto/role.dto';
import { ROLES_SERVICE, type IRolesService } from './interfaces/roles.service.interface';

/** The roles of the organization a request acts in. */
@ApiTags('roles')
@Controller('roles')
export class RolesController {
  constructor(@Inject(ROLES_SERVICE) private readonly roles: IRolesService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.roles.view)
  @ApiOperation({ summary: 'This organization’s roles, the owners’ first' })
  @ApiPaginatedResponse(RoleResponseDto)
  list(@OrganizationId() organizationId: string, @Query() q: SearchPaginationQueryDto) {
    return this.roles.list(organizationId, q);
  }

  @Get('lookup')
  @RequirePermissions(PERMISSIONS.roles.view)
  @ApiOperation({ summary: 'Pick a role: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(RoleLookupDto)
  lookup(@OrganizationId() organizationId: string, @Query() q: UuidLookupQueryDto) {
    return this.roles.lookup(organizationId, q);
  }

  @Get('permissions')
  @RequireAnyPermission(PERMISSIONS.roles.view, PERMISSIONS.members.view)
  @ApiOperation({ summary: 'The keys a role here may hold, grouped by resource' })
  @ApiOkResponse({ type: [RolePermissionGroupDto] })
  permissions() {
    return this.roles.permissionCatalog();
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.roles.view)
  @ApiOperation({ summary: 'A role' })
  @ApiOkResponse({ type: RoleResponseDto })
  @ApiNotFoundResponse()
  get(@OrganizationId() organizationId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.roles.get(organizationId, id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.roles.create)
  @ApiOperation({ summary: 'Create a role' })
  @ApiCreatedResponse({ type: RoleResponseDto })
  @ApiBadRequestResponse({ description: 'ORGANIZATION_ROLE_KEYS_INVALID' })
  @ApiForbiddenResponse({ description: 'ORGANIZATION_KEYS_NOT_HELD' })
  @ApiConflictResponse({ description: 'ROLE_NAME_TAKEN' })
  create(@ActiveOrganization() organization: OrganizationContext, @Body() dto: CreateRoleDto) {
    return this.roles.create(organization, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.roles.update)
  @ApiOperation({ summary: 'Change a role (never the owners’)' })
  @ApiOkResponse({ type: RoleResponseDto })
  @ApiNotFoundResponse()
  @ApiForbiddenResponse({ description: 'ORGANIZATION_KEYS_NOT_HELD' })
  @ApiConflictResponse({ description: 'ROLE_NAME_TAKEN, ORGANIZATION_ROLE_PROTECTED' })
  update(
    @ActiveOrganization() organization: OrganizationContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.roles.update(organization, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.roles.delete)
  @ApiOperation({ summary: 'Delete a role nobody holds (never the owners’ or the default)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ORGANIZATION_ROLE_IN_USE, ORGANIZATION_ROLE_PROTECTED' })
  remove(@OrganizationId() organizationId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.roles.remove(organizationId, id);
  }
}
