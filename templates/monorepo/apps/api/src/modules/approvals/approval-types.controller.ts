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
import { RequireAnyPermission, RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { Locale } from '@rawasi/shared';
import { PERMISSIONS } from '../../common/permissions';
import { RequestLocale } from '../../common/request-locale';
import {
  ApprovalKindDto,
  ApprovalTypeDto,
  ApprovalTypesQueryDto,
  ApproverOptionDto,
  CreateApprovalTypeDto,
  UpdateApprovalTypeDto,
} from './dto/approval-type.dto';
import {
  APPROVAL_TYPES_SERVICE,
  type IApprovalTypesService,
} from './interfaces/approvals.service.interface';
import { Scope } from './scope';

const P = PERMISSIONS.approvalTypes;

/** The kinds of requests people may ask for, and the path each goes through. */
@ApiTags('approvals')
@Controller('approvals')
export class ApprovalTypesController {
  constructor(@Inject(APPROVAL_TYPES_SERVICE) private readonly types: IApprovalTypesService) {}

  @Get('types')
  @RequireAnyPermission(P.view, PERMISSIONS.approvals.create)
  @ApiOperation({ summary: 'The kinds of requests; `active=true`: those I may ask for now' })
  @ApiPaginatedResponse(ApprovalTypeDto)
  list(@Scope() scope: string, @Query() q: ApprovalTypesQueryDto) {
    return this.types.list(scope, q);
  }

  @Get('kinds')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The app’s own records that may need an approval first' })
  @ApiOkResponse({ type: [ApprovalKindDto] })
  kinds(@RequestLocale() locale: Locale) {
    return this.types.kinds(locale);
  }

  @Get('approvers')
  @RequireAnyPermission(P.view, PERMISSIONS.approvals.view)
  @ApiOperation({ summary: 'Who a step may be given to: the roles, then the people' })
  @ApiPaginatedResponse(ApproverOptionDto)
  approvers(@Scope() scope: string, @Query() q: SearchPaginationQueryDto) {
    return this.types.approvers(scope, q);
  }

  @Get('types/:id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A kind of request and its path' })
  @ApiOkResponse({ type: ApprovalTypeDto })
  @ApiNotFoundResponse()
  get(@Scope() scope: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.types.get(scope, id);
  }

  @Post('types')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Add a kind of request, with who agrees to it step by step' })
  @ApiCreatedResponse({ type: ApprovalTypeDto })
  @ApiConflictResponse({ description: 'ALREADY_EXISTS' })
  create(@Scope() scope: string, @Body() dto: CreateApprovalTypeDto) {
    return this.types.create(scope, dto);
  }

  @Patch('types/:id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change it: requests asked for before keep the path they had' })
  @ApiOkResponse({ type: ApprovalTypeDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ALREADY_EXISTS' })
  update(
    @Scope() scope: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateApprovalTypeDto,
  ) {
    return this.types.update(scope, id, dto);
  }

  @Delete('types/:id')
  @RequirePermissions(P.delete)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete it: what was asked for stays' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Scope() scope: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.types.remove(scope, id);
  }
}
