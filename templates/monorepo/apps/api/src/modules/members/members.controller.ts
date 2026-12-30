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
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, UuidLookupQueryDto } from '@rawasi/nest-common';
import {
  ActiveOrganization,
  OrganizationId,
  type OrganizationContext,
} from '@rawasi/nest-organizations';
import { PERMISSIONS } from '../../common/permissions';
import {
  ChangeMemberRoleDto,
  FilterMemberDto,
  MemberAccessDto,
  MemberLookupDto,
  MemberResponseDto,
  SetMemberAccessDto,
} from './dto/member.dto';
import { MEMBERS_SERVICE, type IMembersService } from './interfaces/members.service.interface';

/** The people of the organization a request acts in. They join by invitation (`/invitations`). */
@ApiTags('members')
@Controller('members')
export class MembersController {
  constructor(@Inject(MEMBERS_SERVICE) private readonly members: IMembersService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.members.view)
  @ApiOperation({ summary: 'The members (search by name, email or mobile; by role or team)' })
  @ApiPaginatedResponse(MemberResponseDto)
  list(@OrganizationId() organizationId: string, @Query() q: FilterMemberDto) {
    return this.members.list(organizationId, q);
  }

  @Get('lookup')
  @RequirePermissions(PERMISSIONS.members.view)
  @ApiOperation({
    summary: 'Pick a member, by the person’s id (what `ref:users` fields hold): 15 per page',
  })
  @ApiPaginatedResponse(MemberLookupDto)
  lookup(@OrganizationId() organizationId: string, @Query() q: UuidLookupQueryDto) {
    return this.members.lookup(organizationId, q);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.members.view)
  @ApiOperation({ summary: 'A member' })
  @ApiOkResponse({ type: MemberResponseDto })
  @ApiNotFoundResponse()
  get(@OrganizationId() organizationId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.members.get(organizationId, id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.members.update)
  @ApiOperation({ summary: 'Give a member another role' })
  @ApiOkResponse({ type: MemberResponseDto })
  @ApiNotFoundResponse()
  @ApiForbiddenResponse({ description: 'ORGANIZATION_OWNER_ONLY, ORGANIZATION_KEYS_NOT_HELD' })
  @ApiConflictResponse({ description: 'ORGANIZATION_SELF_CHANGE, ORGANIZATION_LAST_OWNER' })
  changeRole(
    @ActiveOrganization() organization: OrganizationContext,
    @CurrentPrincipal() me: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeMemberRoleDto,
  ) {
    return this.members.changeRole(organization, me, id, dto);
  }

  @Get(':id/access')
  @RequirePermissions(PERMISSIONS.members.view)
  @ApiOperation({
    summary: 'What a member may do and why: their role, what was given to them and taken from them',
  })
  @ApiOkResponse({ type: MemberAccessDto })
  @ApiNotFoundResponse()
  access(
    @ActiveOrganization() organization: OrganizationContext,
    @CurrentPrincipal() me: Principal,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.members.access(organization, me, id);
  }

  @Put(':id/access')
  @RequirePermissions(PERMISSIONS.members.update)
  @ApiOperation({
    summary: 'Set what a member may do: their role, and permissions given to or taken from them',
  })
  @ApiOkResponse({ type: MemberAccessDto })
  @ApiNotFoundResponse()
  @ApiForbiddenResponse({
    description: 'ORGANIZATION_OWNER_ONLY, ORGANIZATION_KEYS_NOT_HELD, USER_ABOVE_YOU',
  })
  @ApiConflictResponse({ description: 'ORGANIZATION_SELF_CHANGE, ORGANIZATION_LAST_OWNER' })
  setAccess(
    @ActiveOrganization() organization: OrganizationContext,
    @CurrentPrincipal() me: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetMemberAccessDto,
  ) {
    return this.members.setAccess(organization, me, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.members.delete)
  @ApiOperation({ summary: 'Take a member out of the organization (their account stays)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiForbiddenResponse({ description: 'ORGANIZATION_OWNER_ONLY' })
  @ApiConflictResponse({ description: 'ORGANIZATION_SELF_CHANGE, ORGANIZATION_LAST_OWNER' })
  remove(
    @ActiveOrganization() organization: OrganizationContext,
    @CurrentPrincipal() me: Principal,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.members.remove(organization, me, id);
  }
}
