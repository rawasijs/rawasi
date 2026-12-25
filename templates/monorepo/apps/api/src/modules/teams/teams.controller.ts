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
import { OrganizationId } from '@rawasi/nest-organizations';
import { PERMISSIONS } from '../../common/permissions';
import {
  AddTeamMemberDto,
  CreateTeamDto,
  TeamLookupDto,
  TeamMemberDto,
  TeamResponseDto,
  UpdateTeamDto,
  UpdateTeamMemberDto,
} from './dto/team.dto';
import { TEAMS_SERVICE, type ITeamsService } from './interfaces/teams.service.interface';

/** The teams of the organization a request acts in. */
@ApiTags('teams')
@Controller('teams')
export class TeamsController {
  constructor(@Inject(TEAMS_SERVICE) private readonly teams: ITeamsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.teams.view)
  @ApiOperation({ summary: 'The teams, with their size and leads' })
  @ApiPaginatedResponse(TeamResponseDto)
  list(@OrganizationId() organizationId: string, @Query() q: SearchPaginationQueryDto) {
    return this.teams.list(organizationId, q);
  }

  @Get('lookup')
  @RequirePermissions(PERMISSIONS.teams.view)
  @ApiOperation({ summary: 'Pick a team: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(TeamLookupDto)
  lookup(@OrganizationId() organizationId: string, @Query() q: UuidLookupQueryDto) {
    return this.teams.lookup(organizationId, q);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.teams.view)
  @ApiOperation({ summary: 'A team' })
  @ApiOkResponse({ type: TeamResponseDto })
  @ApiNotFoundResponse()
  get(@OrganizationId() organizationId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.teams.get(organizationId, id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.teams.create)
  @ApiOperation({ summary: 'Create a team' })
  @ApiCreatedResponse({ type: TeamResponseDto })
  @ApiConflictResponse({ description: 'TEAM_NAME_TAKEN' })
  create(@OrganizationId() organizationId: string, @Body() dto: CreateTeamDto) {
    return this.teams.create(organizationId, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.teams.update)
  @ApiOperation({ summary: 'Change a team' })
  @ApiOkResponse({ type: TeamResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'TEAM_NAME_TAKEN' })
  update(
    @OrganizationId() organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTeamDto,
  ) {
    return this.teams.update(organizationId, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.teams.delete)
  @ApiOperation({ summary: 'Delete a team (its members stay in the organization)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@OrganizationId() organizationId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.teams.remove(organizationId, id);
  }

  @Get(':id/members')
  @RequirePermissions(PERMISSIONS.teams.view)
  @ApiOperation({ summary: 'Who is in a team, its leads first' })
  @ApiPaginatedResponse(TeamMemberDto)
  @ApiNotFoundResponse()
  members(
    @OrganizationId() organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: SearchPaginationQueryDto,
  ) {
    return this.teams.members(organizationId, id, q);
  }

  @Post(':id/members')
  @RequirePermissions(PERMISSIONS.teams.update)
  @ApiOperation({ summary: 'Put a member in a team' })
  @ApiCreatedResponse({ type: TeamMemberDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ALREADY_EXISTS' })
  addMember(
    @OrganizationId() organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddTeamMemberDto,
  ) {
    return this.teams.addMember(organizationId, id, dto);
  }

  @Patch(':id/members/:membershipId')
  @RequirePermissions(PERMISSIONS.teams.update)
  @ApiOperation({ summary: 'Make a team member a lead, or not' })
  @ApiOkResponse({ type: TeamMemberDto })
  @ApiNotFoundResponse()
  updateMember(
    @OrganizationId() organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Body() dto: UpdateTeamMemberDto,
  ) {
    return this.teams.updateMember(organizationId, id, membershipId, dto);
  }

  @Delete(':id/members/:membershipId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.teams.update)
  @ApiOperation({ summary: 'Take a member out of a team' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  removeMember(
    @OrganizationId() organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
  ) {
    return this.teams.removeMember(organizationId, id, membershipId);
  }
}
