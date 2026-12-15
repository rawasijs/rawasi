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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import {
  ApiPaginatedResponse,
  LookupQueryDto,
  SearchPaginationQueryDto,
} from '@rawasi/nest-common';
import { PERMISSIONS } from '../../common/permissions';
import { CreateRoleDto } from './dto/create-role.dto';
import { PermissionResourceDto, RoleLookupDto, RoleResponseDto } from './dto/role-response.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { ROLES_SERVICE, type IRolesService } from './interfaces/roles.service.interface';

@ApiTags('roles')
@Controller('roles')
export class RolesController {
  constructor(@Inject(ROLES_SERVICE) private readonly roles: IRolesService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.roles.view)
  @ApiOperation({ summary: 'List roles' })
  @ApiPaginatedResponse(RoleResponseDto)
  list(@Query() q: SearchPaginationQueryDto) {
    return this.roles.list(q);
  }

  @Get('lookup')
  @RequirePermissions(PERMISSIONS.roles.view)
  @ApiOperation({ summary: 'Pick a role: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(RoleLookupDto)
  lookup(@Query() q: LookupQueryDto) {
    return this.roles.lookup(q);
  }

  @Get('permissions')
  @RequirePermissions(PERMISSIONS.roles.view)
  @ApiOperation({ summary: 'Every permission, grouped by resource, for the role editor' })
  @ApiOkResponse({ type: [PermissionResourceDto] })
  permissions() {
    return this.roles.permissionCatalog();
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.roles.view)
  @ApiOperation({ summary: 'A role' })
  @ApiOkResponse({ type: RoleResponseDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.get(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.roles.create)
  @ApiOperation({ summary: 'Create a role' })
  @ApiCreatedResponse({ type: RoleResponseDto })
  @ApiConflictResponse({ description: 'ROLE_NAME_TAKEN' })
  create(@Body() dto: CreateRoleDto) {
    return this.roles.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.roles.update)
  @ApiOperation({ summary: 'Change a role' })
  @ApiOkResponse({ type: RoleResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ROLE_NAME_TAKEN' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRoleDto) {
    return this.roles.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.roles.delete)
  @ApiOperation({ summary: 'Delete a role nobody holds' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ROLE_IN_USE' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.remove(id);
  }
}
