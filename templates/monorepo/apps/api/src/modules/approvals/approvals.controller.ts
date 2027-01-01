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
  Put,
  Query,
  Req,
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
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { accessOf } from '../../common/access';
import { actorOf } from '../../common/authority';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { PERMISSIONS } from '../../common/permissions';
import {
  ApprovalCountsDto,
  ApprovalRequestDetailDto,
  ApprovalRequestDto,
  ApprovalRequestsQueryDto,
  CreateApprovalRequestDto,
  DecideApprovalDto,
  MyApprovalDelegationDto,
  SetApprovalDelegationDto,
} from './dto/approval-request.dto';
import {
  APPROVALS_SERVICE,
  type ApprovalCaller,
  type IApprovalsService,
} from './interfaces/approvals.service.interface';
import { Scope } from './scope';

const P = PERMISSIONS.approvals;

const callerOf = (scopeId: string, me: Principal, request: unknown): ApprovalCaller => ({
  scopeId,
  userId: me.userId,
  seesAll: accessOf(me, request).can(P.viewAll),
});
/** Only a person agrees or refuses, whatever a program they connected may do for them. */
const assertPerson = (me: Principal) => {
  if (actorOf(me).program)
    throw AppError.forbidden(ERROR_CODES.FORBIDDEN, 'Only a person decides on a request');
};

/** What people ask for, and what waits for them to agree. */
@ApiTags('approvals')
@Controller('approvals')
export class ApprovalsController {
  constructor(@Inject(APPROVALS_SERVICE) private readonly approvals: IApprovalsService) {}

  @Get('requests')
  @RequirePermissions(P.view)
  @ApiOperation({
    summary: 'Requests: mine (the newest first), those that wait for me (the oldest first), or all',
  })
  @ApiPaginatedResponse(ApprovalRequestDto)
  list(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Query() q: ApprovalRequestsQueryDto,
  ) {
    return this.approvals.list(callerOf(scope, me, request), q);
  }

  @Get('counts')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'How many wait for me, and how many of mine wait for others' })
  @ApiOkResponse({ type: ApprovalCountsDto })
  counts(@Scope() scope: string, @CurrentPrincipal() me: Principal, @Req() request: unknown) {
    return this.approvals.counts(callerOf(scope, me, request));
  }

  @Get('delegation')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Who decides in my place while I am away' })
  @ApiOkResponse({ type: MyApprovalDelegationDto })
  delegation(@Scope() scope: string, @CurrentPrincipal() me: Principal, @Req() request: unknown) {
    return this.approvals.delegation(callerOf(scope, me, request));
  }

  @Put('delegation')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Hand what waits for me to someone, from a day to a day' })
  @ApiOkResponse({ type: MyApprovalDelegationDto })
  setDelegation(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Body() dto: SetApprovalDelegationDto,
  ) {
    assertPerson(me);
    return this.approvals.setDelegation(callerOf(scope, me, request), dto);
  }

  @Delete('delegation')
  @RequirePermissions(P.view)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'I am back: nobody decides in my place' })
  @ApiNoContentResponse()
  endDelegation(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
  ) {
    assertPerson(me);
    return this.approvals.endDelegation(callerOf(scope, me, request));
  }

  @Post('requests')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Ask for something: it goes to the first who agree' })
  @ApiCreatedResponse({ type: ApprovalRequestDetailDto })
  @ApiConflictResponse({ description: 'APPROVAL_STEP_EMPTY' })
  create(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Body() dto: CreateApprovalRequestDto,
  ) {
    return this.approvals.create(callerOf(scope, me, request), dto);
  }

  @Get('requests/:id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A request, its steps, and what each person decided' })
  @ApiOkResponse({ type: ApprovalRequestDetailDto })
  @ApiNotFoundResponse()
  get(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.approvals.get(callerOf(scope, me, request), id);
  }

  @Post('requests/:id/decision')
  @RequirePermissions(P.view)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Agree to it, or refuse it and say why' })
  @ApiOkResponse({ type: ApprovalRequestDetailDto })
  @ApiNotFoundResponse()
  @ApiForbiddenResponse({ description: 'APPROVAL_NOT_ALLOWED, APPROVAL_SELF' })
  @ApiConflictResponse({ description: 'APPROVAL_NOT_PENDING, APPROVAL_ALREADY_DECIDED' })
  decide(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideApprovalDto,
  ) {
    assertPerson(me);
    return this.approvals.decide(callerOf(scope, me, request), id, dto);
  }

  @Post('requests/:id/cancel')
  @RequirePermissions(P.create)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw my own request, while it waits' })
  @ApiOkResponse({ type: ApprovalRequestDetailDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'APPROVAL_NOT_PENDING' })
  cancel(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.approvals.cancel(callerOf(scope, me, request), id);
  }
}
