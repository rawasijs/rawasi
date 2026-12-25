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
  SearchPaginationQueryDto,
  UuidLookupQueryDto,
} from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import { CreateStaffRoleDto } from './dto/create-staff-role.dto';
import {
  PermissionResourceDto,
  StaffRoleLookupDto,
  StaffRoleResponseDto,
} from './dto/staff-role-response.dto';
import { UpdateStaffRoleDto } from './dto/update-staff-role.dto';
import {
  STAFF_ROLES_SERVICE,
  type IStaffRolesService,
} from './interfaces/staff-roles.service.interface';

/** The roles of the app's own staff, for the people who run it. */
@ApiTags('platform')
@Controller('platform/roles')
export class StaffRolesController {
  constructor(@Inject(STAFF_ROLES_SERVICE) private readonly roles: IStaffRolesService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.staffRoles.view)
  @ApiOperation({ summary: 'List the staff roles' })
  @ApiPaginatedResponse(StaffRoleResponseDto)
  list(@Query() q: SearchPaginationQueryDto) {
    return this.roles.list(q);
  }

  @Get('lookup')
  @RequirePermissions(PERMISSIONS.staffRoles.view)
  @ApiOperation({ summary: 'Pick a staff role: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(StaffRoleLookupDto)
  lookup(@Query() q: UuidLookupQueryDto) {
    return this.roles.lookup(q);
  }

  @Get('permissions')
  @RequirePermissions(PERMISSIONS.staffRoles.view)
  @ApiOperation({ summary: 'Every permission, grouped by resource, for the staff role editor' })
  @ApiOkResponse({ type: [PermissionResourceDto] })
  permissions() {
    return this.roles.permissionCatalog();
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.staffRoles.view)
  @ApiOperation({ summary: 'A staff role' })
  @ApiOkResponse({ type: StaffRoleResponseDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.get(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.staffRoles.create)
  @ApiOperation({ summary: 'Create a staff role' })
  @ApiCreatedResponse({ type: StaffRoleResponseDto })
  @ApiConflictResponse({ description: 'ROLE_NAME_TAKEN' })
  create(@Body() dto: CreateStaffRoleDto) {
    return this.roles.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.staffRoles.update)
  @ApiOperation({ summary: 'Change a staff role' })
  @ApiOkResponse({ type: StaffRoleResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ROLE_NAME_TAKEN' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateStaffRoleDto) {
    return this.roles.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.staffRoles.delete)
  @ApiOperation({ summary: 'Delete a staff role nobody holds' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ROLE_IN_USE' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.remove(id);
  }
}
