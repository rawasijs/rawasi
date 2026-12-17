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
  ApiForbiddenResponse,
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
import {
  ActiveOrganization,
  OrganizationId,
  type OrganizationContext,
} from '@rawasi/nest-organizations';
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

/**
 * Invitations to the organization a request acts in: inviting takes `members:create`, seeing them
 * `members:view`, cancelling `members:delete`. Opening and accepting the link are public.
 */
@ApiTags('invitations')
@Controller('invitations')
export class InvitationsController {
  constructor(@Inject(INVITATIONS_SERVICE) private readonly invitations: IInvitationsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.members.view)
  @ApiOperation({ summary: 'Invitations not accepted yet (search by email), newest first' })
  @ApiPaginatedResponse(InvitationResponseDto)
  list(@OrganizationId() organizationId: string, @Query() q: FilterInvitationDto) {
    return this.invitations.list(organizationId, q);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.members.create)
  @ApiOperation({
    summary: 'Invite someone by email to this organization, with one of its roles',
    description: 'Inviting the same email again replaces the earlier invitation.',
  })
  @ApiCreatedResponse({ type: InvitationResponseDto })
  @ApiForbiddenResponse({ description: 'ORGANIZATION_OWNER_ONLY, ORGANIZATION_KEYS_NOT_HELD' })
  @ApiConflictResponse({
    description: 'ORGANIZATION_ALREADY_MEMBER, ORGANIZATION_MEMBER_LIMIT (`meta.limit`)',
  })
  invite(
    @ActiveOrganization() organization: OrganizationContext,
    @CurrentPrincipal() me: Principal,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitations.invite(organization, me, dto);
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
  @ApiOperation({
    summary: 'Accept: join the organization (someone new writes a name and a password)',
  })
  @ApiCreatedResponse({ type: AcceptedInvitationDto })
  @ApiNotFoundResponse({ description: 'INVITATION_INVALID' })
  @ApiConflictResponse({ description: 'USER_MOBILE_TAKEN' })
  @ApiTooManyRequestsResponse()
  accept(@Body() dto: AcceptInvitationDto) {
    return this.invitations.accept(dto);
  }

  @Post(':id/resend')
  @RequirePermissions(PERMISSIONS.members.create)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a new link (the old one stops working), valid for 7 days again' })
  @ApiOkResponse({ type: InvitationResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ORGANIZATION_ALREADY_MEMBER: they joined already' })
  resend(
    @ActiveOrganization() organization: OrganizationContext,
    @CurrentPrincipal() me: Principal,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.invitations.resend(organization, me, id);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.members.delete)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel an invitation: its link stops working' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  cancel(@OrganizationId() organizationId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.cancel(organizationId, id);
  }
}
