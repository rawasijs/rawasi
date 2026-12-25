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
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, PaginationQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../common/permissions';
import {
  CreateFollowUpNoteDto,
  FollowUpAssigneeOptionDto,
  FollowUpAssigneeQueryDto,
  FollowUpCountsDto,
  FollowUpDto,
  FollowUpEntryDto,
  FollowUpQueryDto,
  FollowUpScopeDto,
  UpdateFollowUpDto,
} from './dto/follow-up.dto';
import {
  FOLLOW_UPS_SERVICE,
  type IFollowUpsService,
} from './interfaces/follow-ups.service.interface';

const P = PERMISSIONS.followUps;

/** A record is named by its resource and its id, as attachments and the activity log name it. */
@ApiTags('follow-ups')
@Controller('follow-ups')
export class FollowUpsController {
  constructor(@Inject(FOLLOW_UPS_SERVICE) private readonly followUps: IFollowUpsService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({
    summary: 'The records someone goes back to: today’s and the late, coming, with no day, or done',
  })
  @ApiPaginatedResponse(FollowUpDto)
  list(@CurrentPrincipal() me: Principal, @Query() q: FollowUpQueryDto) {
    return this.followUps.list(me, q);
  }

  @Get('counts')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'How many wait today, how many are late, coming or with no day yet' })
  @ApiOkResponse({ type: FollowUpCountsDto })
  counts(@CurrentPrincipal() me: Principal, @Query() q: FollowUpScopeDto) {
    return this.followUps.counts(me, q);
  }

  @Get('assignees')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Pick who follows a record up: people on the staff who may' })
  @ApiPaginatedResponse(FollowUpAssigneeOptionDto)
  assignees(@Query() q: FollowUpAssigneeQueryDto) {
    return this.followUps.assignees(q);
  }

  @Get(':entityType/:entityId')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Who goes back to a record, and when' })
  @ApiOkResponse({ type: FollowUpDto })
  @ApiNotFoundResponse()
  get(
    @CurrentPrincipal() me: Principal,
    @Param('entityType') entityType: string,
    @Param('entityId', ParseUUIDPipe) entityId: string,
  ) {
    return this.followUps.get(me, { entityType, entityId });
  }

  @Patch(':entityType/:entityId')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Give a record to someone, set the day to go back to it, or finish it' })
  @ApiOkResponse({ type: FollowUpDto })
  @ApiNotFoundResponse()
  update(
    @CurrentPrincipal() me: Principal,
    @Param('entityType') entityType: string,
    @Param('entityId', ParseUUIDPipe) entityId: string,
    @Body() dto: UpdateFollowUpDto,
  ) {
    return this.followUps.update(me, { entityType, entityId }, dto);
  }

  @Get(':entityType/:entityId/entries')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A record’s story: its notes and what was decided, the newest first' })
  @ApiPaginatedResponse(FollowUpEntryDto)
  @ApiNotFoundResponse()
  entries(
    @CurrentPrincipal() me: Principal,
    @Param('entityType') entityType: string,
    @Param('entityId', ParseUUIDPipe) entityId: string,
    @Query() q: PaginationQueryDto,
  ) {
    return this.followUps.entries(me, { entityType, entityId }, q);
  }

  @Post(':entityType/:entityId/notes')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Write a note on a record, for the team' })
  @ApiCreatedResponse({ type: FollowUpEntryDto })
  @ApiNotFoundResponse()
  addNote(
    @CurrentPrincipal() me: Principal,
    @Param('entityType') entityType: string,
    @Param('entityId', ParseUUIDPipe) entityId: string,
    @Body() dto: CreateFollowUpNoteDto,
  ) {
    return this.followUps.addNote(me, { entityType, entityId }, dto.body);
  }

  @Delete(':entityType/:entityId/notes/:noteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Delete a note: your own, or anyone’s for an administrator' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  removeNote(
    @CurrentPrincipal() me: Principal,
    @Param('entityType') entityType: string,
    @Param('entityId', ParseUUIDPipe) entityId: string,
    @Param('noteId', ParseUUIDPipe) noteId: string,
  ) {
    return this.followUps.removeNote(me, { entityType, entityId }, noteId);
  }
}
