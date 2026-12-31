import {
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
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import type { Locale } from '@rawasi/shared';
import { actorOf } from '../../common/authority';
import { PERMISSIONS } from '../../common/permissions';
import { RequestLocale } from '../../common/request-locale';
import { TrashItemDto, TrashQueryDto, TrashTypeDto } from './dto/trash.dto';
import { TRASH_SERVICE, type ITrashService, type TrashCaller } from './interfaces/trash.interface';

const P = PERMISSIONS.platformTrash;

function callerOf(me: Principal, locale: Locale): TrashCaller {
  const { isAdmin, permissions } = actorOf(me);
  return { scopeId: null, locale, can: (key) => isAdmin || permissions.includes(key) };
}

/**
 * What was deleted, for 30 days: seen by whoever may see that kind of record, brought back or
 * deleted for good by whoever may delete it.
 * rawasi:feature organizations
 * Here what belongs to the app's own staff; an organization's is under `/trash`.
 * rawasi:end organizations
 */
@ApiTags('platform')
@Controller('platform/trash')
export class PlatformTrashController {
  constructor(@Inject(TRASH_SERVICE) private readonly trash: ITrashService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What was deleted, the latest first, of the kinds I may see' })
  @ApiPaginatedResponse(TrashItemDto)
  list(
    @CurrentPrincipal() me: Principal,
    @RequestLocale() locale: Locale,
    @Query() q: TrashQueryDto,
  ) {
    return this.trash.list(callerOf(me, locale), q);
  }

  @Get('types')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The kinds of records there are, with how many of each' })
  @ApiOkResponse({ type: [TrashTypeDto] })
  types(@CurrentPrincipal() me: Principal, @RequestLocale() locale: Locale) {
    return this.trash.types(callerOf(me, locale));
  }

  @Post(':id/restore')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Bring it back as it was, with what was deleted with it' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'TRASH_TAKEN, TRASH_PARENT_GONE' })
  restore(
    @CurrentPrincipal() me: Principal,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trash.restore(callerOf(me, locale), id);
  }

  @Delete(':id')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete it for good, its files too' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  purge(
    @CurrentPrincipal() me: Principal,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trash.purge(callerOf(me, locale), id);
  }
}
