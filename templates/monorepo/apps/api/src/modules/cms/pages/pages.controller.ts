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
  ApiBadRequestResponse,
  ApiExtraModels,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, PaginationQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  BLOCK_DTOS,
  PreviewLinkDto,
  PublishDto,
  RestoreRevisionDto,
  RevisionDto,
} from '../common/content.dto';
import {
  CmsPageDto,
  CmsPageFilterDto,
  CmsEntryLookupDto,
  CmsEntryLookupQueryDto,
  CmsPageSummaryDto,
  CreateCmsPageDto,
  UpdateCmsPageDto,
} from './dto/page.dto';
import { CMS_PAGES_SERVICE, type ICmsPagesService } from './interfaces/pages.service.interface';

const P = PERMISSIONS.cmsPages;

@ApiExtraModels(...BLOCK_DTOS)
@ApiTags('cms')
@Controller('cms/pages')
export class CmsPagesController {
  constructor(@Inject(CMS_PAGES_SERVICE) private readonly pages: ICmsPagesService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'List the site’s pages (search, language, state)' })
  @ApiPaginatedResponse(CmsPageSummaryDto)
  list(@Query() q: CmsPageFilterDto) {
    return this.pages.list(q);
  }

  @Get('lookup')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Pick a page: 15 per page, search, includeIds, a language' })
  @ApiPaginatedResponse(CmsEntryLookupDto)
  lookup(@Query() q: CmsEntryLookupQueryDto) {
    return this.pages.lookup(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A page, with its body, images and translations' })
  @ApiOkResponse({ type: CmsPageDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.get(id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Write a page (a draft)' })
  @ApiCreatedResponse({ type: CmsPageDto })
  @ApiBadRequestResponse({
    description: 'CMS_SLUG_INVALID, CMS_BLOCK_INVALID, CMS_TRANSLATION_INVALID',
  })
  @ApiConflictResponse({ description: 'CMS_SLUG_TAKEN' })
  create(@Body() dto: CreateCmsPageDto, @CurrentPrincipal() me: Principal) {
    return this.pages.create(dto, me.userId);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a page (the version opened; the one before is kept)' })
  @ApiOkResponse({ type: CmsPageDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_EDIT_CONFLICT, CMS_SLUG_TAKEN' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCmsPageDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.pages.update(id, dto, me.userId);
  }

  @Post(':id/duplicate')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Copy a page: a draft at an address of its own' })
  @ApiCreatedResponse({ type: CmsPageDto })
  @ApiNotFoundResponse()
  duplicate(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.pages.duplicate(id, me.userId);
  }

  @Post(':id/home')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.view, PERMISSIONS.cmsSettings.update)
  @ApiOperation({ summary: 'Make a page the site’s home (its Arabic page, when a translation)' })
  @ApiOkResponse({ type: CmsPageDto })
  @ApiNotFoundResponse()
  @ApiBadRequestResponse({ description: 'CMS_HOME_NOT_ARABIC' })
  makeHome(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.makeHome(id);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.publish)
  @ApiOperation({ summary: 'Publish a page now, or at a time ahead (scheduled)' })
  @ApiOkResponse({ type: CmsPageDto })
  @ApiNotFoundResponse()
  publish(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PublishDto) {
    return this.pages.publish(id, dto);
  }

  @Post(':id/unpublish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.publish)
  @ApiOperation({ summary: 'Take a page back to draft' })
  @ApiOkResponse({ type: CmsPageDto })
  @ApiNotFoundResponse()
  unpublish(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.unpublish(id);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.publish)
  @ApiOperation({ summary: 'Take a page down and keep it' })
  @ApiOkResponse({ type: CmsPageDto })
  @ApiNotFoundResponse()
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.archive(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a page and its history' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.remove(id);
  }

  @Get(':id/revisions')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A page’s earlier versions, newest first' })
  @ApiPaginatedResponse(RevisionDto)
  @ApiNotFoundResponse()
  revisions(@Param('id', ParseUUIDPipe) id: string, @Query() q: PaginationQueryDto) {
    return this.pages.revisions(id, q);
  }

  @Post(':id/revisions/:revisionId/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Put an earlier version back (the current one is kept)' })
  @ApiOkResponse({ type: CmsPageDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_EDIT_CONFLICT' })
  restore(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('revisionId', ParseUUIDPipe) revisionId: string,
    @Body() dto: RestoreRevisionDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.pages.restore(id, revisionId, dto.version, me.userId);
  }

  @Post(':id/preview')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A link that shows the page on the site, as a draft too (an hour)' })
  @ApiOkResponse({ type: PreviewLinkDto })
  @ApiNotFoundResponse()
  preview(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.preview(id);
  }
}
