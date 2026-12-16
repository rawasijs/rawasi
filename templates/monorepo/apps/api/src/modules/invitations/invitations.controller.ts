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
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentPrincipal, Public, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../common/permissions';
import {
  AcceptInvitationDto,
  CreateInvitationDto,
  FilterInvitationDto,
  InvitationTokenDto,
} from './dto/invitation.dto';
import {
  AcceptedInvitationDto,
  InvitationPreviewDto,
  InvitationResponseDto,
} from './dto/invitation-response.dto';
import {
  INVITATIONS_SERVICE,
  type IInvitationsService,
} from './interfaces/invitations.service.interface';

/** Tries per address per minute on the link's two public routes. */
const LINK_LIMIT = { default: { limit: 10, ttl: 60_000 } };

/** Inviting is adding a person: it takes `users:create`, and seeing invitations `users:view`. */
@ApiTags('invitations')
@Controller('invitations')
export class InvitationsController {
  constructor(@Inject(INVITATIONS_SERVICE) private readonly invitations: IInvitationsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({ summary: 'Invitations not accepted yet (search by email), newest first' })
  @ApiPaginatedResponse(InvitationResponseDto)
  list(@Query() q: FilterInvitationDto) {
    return this.invitations.list(q);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.users.create)
  @ApiOperation({
    summary: 'Invite someone by email: a link to write their name and password',
    description: 'Inviting the same email again replaces the earlier invitation.',
  })
  @ApiCreatedResponse({ type: InvitationResponseDto })
  @ApiConflictResponse({ description: 'USER_EMAIL_TAKEN: they already sign in' })
  invite(@Body() dto: CreateInvitationDto, @CurrentPrincipal() me: Principal) {
    return this.invitations.invite(dto, me.userId);
  }

  @Post('preview')
  @Public()
  @Throttle(LINK_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Whose invitation a link is, while it works' })
  @ApiOkResponse({ type: InvitationPreviewDto })
  @ApiNotFoundResponse({ description: 'INVITATION_INVALID' })
  @ApiTooManyRequestsResponse()
  preview(@Body() dto: InvitationTokenDto) {
    return this.invitations.preview(dto.token);
  }

  @Post('accept')
  @Public()
  @Throttle(LINK_LIMIT)
  @ApiOperation({ summary: 'Accept: become a person here with a name and a password' })
  @ApiCreatedResponse({ type: AcceptedInvitationDto })
  @ApiNotFoundResponse({ description: 'INVITATION_INVALID' })
  @ApiConflictResponse({ description: 'USER_EMAIL_TAKEN; USER_MOBILE_TAKEN' })
  @ApiTooManyRequestsResponse()
  accept(@Body() dto: AcceptInvitationDto) {
    return this.invitations.accept(dto);
  }

  @Post(':id/resend')
  @RequirePermissions(PERMISSIONS.users.create)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a new link (the old one stops working), valid for 7 days again' })
  @ApiOkResponse({ type: InvitationResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'USER_EMAIL_TAKEN: they already sign in' })
  resend(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.invitations.resend(id, me.userId);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.users.create)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel an invitation: its link stops working' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.cancel(id);
  }
}
