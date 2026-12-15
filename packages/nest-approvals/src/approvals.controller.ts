import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  type Type,
} from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import type { RouteAuth } from './auth';
import { ApprovalsService } from './approvals.service';

export class DecideApprovalDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';

  @ApiPropertyOptional({ type: String, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class ApprovalInboxQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @Matches(/^[a-z][a-z0-9-]*$/)
  subjectType?: string;
}

export class ApprovalSubjectQueryDto {
  @ApiProperty({ type: String })
  @Matches(/^[a-z][a-z0-9-]*$/)
  subjectType!: string;

  @ApiProperty({ type: String })
  @IsString()
  @MaxLength(64)
  subjectId!: string;
}

export interface ApprovalsPermissions {
  view: string;
  decide: string;
}

interface UserRequest {
  user?: unknown;
}

/** The module's routes, built with the project's auth decorators and permission keys. */
export function createApprovalsController(
  auth: RouteAuth,
  permissions: ApprovalsPermissions,
): Type<unknown> {
  @ApiTags('approvals')
  @Controller('approvals')
  class ApprovalsController {
    constructor(private readonly approvals: ApprovalsService) {}

    @Get('inbox')
    @auth.require(permissions.view)
    @ApiOperation({ summary: 'Approvals waiting for me (or for someone who delegated to me)' })
    async inbox(@Req() req: UserRequest, @Query() q: ApprovalInboxQueryDto) {
      const actor = await this.approvals.actorFrom(req.user);
      const { data, total } = await this.approvals.inbox(actor, {
        page: q.page,
        limit: q.limit,
        ...(q.subjectType ? { subjectType: q.subjectType } : {}),
      });
      return paginated(data, total, q.page, q.limit);
    }

    @Get()
    @auth.require(permissions.view)
    @ApiOperation({ summary: 'Approval history of one subject' })
    forSubject(@Query() q: ApprovalSubjectQueryDto) {
      return this.approvals.forSubject(q.subjectType, q.subjectId);
    }

    @Get(':id')
    @auth.require(permissions.view)
    @ApiOperation({ summary: 'One approval request with its steps and decisions' })
    get(@Param('id', ParseUUIDPipe) id: string) {
      return this.approvals.get(id);
    }

    @Post(':id/decision')
    @auth.require(permissions.decide)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Approve or reject the current step' })
    async decide(
      @Req() req: UserRequest,
      @Param('id', ParseUUIDPipe) id: string,
      @Body() dto: DecideApprovalDto,
    ) {
      return this.approvals.decide(
        id,
        await this.approvals.actorFrom(req.user),
        dto.decision,
        dto.comment,
      );
    }

    @Post(':id/cancel')
    @auth.require(permissions.view)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Cancel my own pending request' })
    async cancel(@Req() req: UserRequest, @Param('id', ParseUUIDPipe) id: string) {
      return this.approvals.cancel(id, (await this.approvals.actorFrom(req.user)).id);
    }
  }
  return ApprovalsController;
}
