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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import type { Locale } from '@rawasi/shared';
import { SHEET_FILES } from '@rawasi/spreadsheets';
import { accessOf } from '../../common/access';
import { PERMISSIONS } from '../../common/permissions';
import { RequestLocale } from '../../common/request-locale';
import {
  CheckSheetImportDto,
  SheetImportDetailDto,
  SheetImportDto,
  SheetImportsQueryDto,
  SheetTargetDto,
} from './dto/spreadsheets.dto';
import {
  SPREADSHEETS_SERVICE,
  type ISpreadsheetsService,
  type SheetCaller,
  type UploadedSheet,
} from './interfaces/spreadsheets.service.interface';
import { UPLOAD_RATE_LIMIT } from './sheet-file';

const P = PERMISSIONS.spreadsheets;
const FILE = { schema: { type: 'string', format: 'binary' } } as const;

function callerOf(me: Principal, request: unknown, locale: Locale): SheetCaller {
  const access = accessOf(me, request);
  return {
    // rawasi:feature organizations
    organizationId: access.scopeId,
    // rawasi:end organizations
    userId: me.userId,
    locale,
    can: access.can,
  };
}

/**
 * CSV and Excel files into the modules' lists: a template to fill in, the file taken in, its
 * columns matched, its rows checked, then saved. Each step answers with the import as it is; ask
 * again (`GET`) while it is `checking` or `saving`. Exports are each module's own
 * (`GET /<resource>/export`).
 */
@ApiTags('spreadsheets')
@Controller('spreadsheets')
export class SpreadsheetsController {
  constructor(@Inject(SPREADSHEETS_SERVICE) private readonly sheets: ISpreadsheetsService) {}

  @Get('template')
  @RequirePermissions(P.import)
  @ApiOperation({ summary: 'An empty workbook with a module’s columns, to fill in' })
  @ApiProduces(SHEET_FILES.xlsx.mime)
  @ApiOkResponse(FILE)
  @ApiNotFoundResponse()
  template(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Query() { resource }: SheetTargetDto,
  ) {
    return this.sheets.template(callerOf(me, request, locale), resource);
  }

  @Get('imports')
  @RequirePermissions(P.import)
  @ApiOperation({ summary: 'My imports, the latest first' })
  @ApiPaginatedResponse(SheetImportDto)
  list(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Query() q: SheetImportsQueryDto,
  ) {
    return this.sheets.list(callerOf(me, request, locale), q);
  }

  @Post('imports')
  @RequirePermissions(P.import)
  @Throttle(UPLOAD_RATE_LIMIT)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload a CSV or Excel file for a module, up to IMPORT_MAX_MB' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'resource'],
      properties: {
        file: { type: 'string', format: 'binary' },
        resource: { type: 'string', example: 'invoices' },
      },
    },
  })
  @ApiCreatedResponse({ type: SheetImportDetailDto })
  @ApiBadRequestResponse({
    description:
      'SHEET_TYPE_NOT_SUPPORTED, SHEET_LOCKED, SHEET_UNREADABLE, SHEET_EMPTY or SHEET_TOO_MANY_COLUMNS',
  })
  @ApiPayloadTooLargeResponse({ description: 'FILE_TOO_LARGE' })
  start(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Body() { resource }: SheetTargetDto,
    @UploadedFile() file: UploadedSheet | undefined,
  ) {
    return this.sheets.start(callerOf(me, request, locale), resource, file);
  }

  @Get('imports/:id')
  @RequirePermissions(P.import)
  @ApiOperation({ summary: 'One of my imports: its columns, then its preview and problems' })
  @ApiOkResponse({ type: SheetImportDetailDto })
  @ApiNotFoundResponse()
  get(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.sheets.get(callerOf(me, request, locale), id);
  }

  @Put('imports/:id/columns')
  @RequirePermissions(P.import)
  @ApiOperation({ summary: 'Match the file’s columns and check every row (in the background)' })
  @ApiOkResponse({ type: SheetImportDetailDto })
  @ApiBadRequestResponse({ description: 'SHEET_COLUMNS_MISSING' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'INVALID_TRANSITION' })
  check(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CheckSheetImportDto,
  ) {
    return this.sheets.check(callerOf(me, request, locale), id, dto);
  }

  @Post('imports/:id/confirm')
  @RequirePermissions(P.import)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save the rows without problems, all at once (in the background)' })
  @ApiOkResponse({ type: SheetImportDetailDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'INVALID_TRANSITION' })
  confirm(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.sheets.confirm(callerOf(me, request, locale), id);
  }

  @Get('imports/:id/problems')
  @RequirePermissions(P.import)
  @ApiOperation({ summary: 'The refused rows with what is wrong in each, to fix and upload again' })
  @ApiProduces(SHEET_FILES.xlsx.mime)
  @ApiOkResponse(FILE)
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'INVALID_TRANSITION' })
  problems(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.sheets.problems(callerOf(me, request, locale), id);
  }

  @Delete('imports/:id')
  @RequirePermissions(P.import)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Give up an import: its file and rows go, records already saved stay' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'INVALID_TRANSITION' })
  discard(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.sheets.discard(callerOf(me, request, locale), id);
  }
}
