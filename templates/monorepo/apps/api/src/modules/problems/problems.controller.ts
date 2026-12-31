import {
  Body,
  Controller,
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
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CurrentPrincipal,
  RequirePermissions,
  SkipPermissionCheck,
  type Principal,
} from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../common/permissions';
import {
  ProblemDetailDto,
  ProblemDto,
  ProblemsQueryDto,
  ReportPageErrorDto,
  ServerHealthDto,
} from './dto/problem.dto';
import { PROBLEMS_SERVICE, type IProblemsService } from './interfaces/problems.interface';

/** What broke, for the people who run the app: each error once, with how often it was met. */
@ApiTags('platform')
@Controller('platform/problems')
export class ProblemsController {
  constructor(@Inject(PROBLEMS_SERVICE) private readonly problems: IProblemsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.problems.view)
  @ApiOperation({ summary: 'What broke and is not resolved (or what was), the last met first' })
  @ApiPaginatedResponse(ProblemDto)
  list(@Query() q: ProblemsQueryDto) {
    return this.problems.list(q);
  }

  @Get('server')
  @RequirePermissions(PERMISSIONS.problems.view)
  @ApiOperation({ summary: 'The server: its last backup, and what is left of its disk' })
  @ApiOkResponse({ type: ServerHealthDto })
  server() {
    return this.problems.server();
  }

  @Post('pages')
  @SkipPermissionCheck() // whoever's page broke
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'A page of the web app broke: told by the app itself' })
  @ApiNoContentResponse()
  reportPage(@Body() dto: ReportPageErrorDto) {
    this.problems.reportPage(dto);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.problems.view)
  @ApiOperation({ summary: 'One of them, with the calls it happened in' })
  @ApiOkResponse({ type: ProblemDetailDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.problems.get(id);
  }

  @Post(':id/resolve')
  @RequirePermissions(PERMISSIONS.problems.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'It is fixed: met again, it opens again and the staff are told' })
  @ApiOkResponse({ type: ProblemDetailDto })
  @ApiNotFoundResponse()
  resolve(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.problems.resolve(id, me.userId);
  }
}
