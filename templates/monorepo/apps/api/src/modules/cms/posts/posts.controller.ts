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
import { CmsEntryLookupDto, CmsEntryLookupQueryDto } from '../pages/dto/page.dto';
import {
  CmsPostDto,
  CmsPostFilterDto,
  CmsPostSummaryDto,
  CreateCmsPostDto,
  UpdateCmsPostDto,
} from './dto/post.dto';
import { CMS_POSTS_SERVICE, type ICmsPostsService } from './interfaces/posts.service.interface';

const P = PERMISSIONS.cmsPosts;

@ApiExtraModels(...BLOCK_DTOS)
@ApiTags('cms')
@Controller('cms/posts')
export class CmsPostsController {
  constructor(@Inject(CMS_POSTS_SERVICE) private readonly posts: ICmsPostsService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'List posts (search, language, state, category, tag, featured)' })
  @ApiPaginatedResponse(CmsPostSummaryDto)
  list(@Query() q: CmsPostFilterDto) {
    return this.posts.list(q);
  }

  @Get('lookup')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Pick a post: 15 per page, search, includeIds, a language' })
  @ApiPaginatedResponse(CmsEntryLookupDto)
  lookup(@Query() q: CmsEntryLookupQueryDto) {
    return this.posts.lookup(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A post, with its body, images and translations' })
  @ApiOkResponse({ type: CmsPostDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.posts.get(id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Write a post (a draft; its author is who writes it)' })
  @ApiCreatedResponse({ type: CmsPostDto })
  @ApiBadRequestResponse({
    description:
      'CMS_SLUG_INVALID, CMS_BLOCK_INVALID, CMS_TRANSLATION_INVALID, NOT_FOUND (categoryId)',
  })
  @ApiConflictResponse({ description: 'CMS_SLUG_TAKEN' })
  create(@Body() dto: CreateCmsPostDto, @CurrentPrincipal() me: Principal) {
    return this.posts.create(dto, me.userId);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a post (the version opened; the one before is kept)' })
  @ApiOkResponse({ type: CmsPostDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_EDIT_CONFLICT, CMS_SLUG_TAKEN' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCmsPostDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.posts.update(id, dto, me.userId);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.publish)
  @ApiOperation({
    summary: 'Publish a post now, at a time ahead (scheduled), or with an earlier date',
  })
  @ApiOkResponse({ type: CmsPostDto })
  @ApiNotFoundResponse()
  publish(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PublishDto) {
    return this.posts.publish(id, dto);
  }

  @Post(':id/unpublish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.publish)
  @ApiOperation({ summary: 'Take a post back to draft' })
  @ApiOkResponse({ type: CmsPostDto })
  @ApiNotFoundResponse()
  unpublish(@Param('id', ParseUUIDPipe) id: string) {
    return this.posts.unpublish(id);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.publish)
  @ApiOperation({ summary: 'Take a post down and keep it' })
  @ApiOkResponse({ type: CmsPostDto })
  @ApiNotFoundResponse()
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.posts.archive(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a post and its history' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.posts.remove(id);
  }

  @Get(':id/revisions')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A post’s earlier versions, newest first' })
  @ApiPaginatedResponse(RevisionDto)
  @ApiNotFoundResponse()
  revisions(@Param('id', ParseUUIDPipe) id: string, @Query() q: PaginationQueryDto) {
    return this.posts.revisions(id, q);
  }

  @Post(':id/revisions/:revisionId/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Put an earlier version back (the current one is kept)' })
  @ApiOkResponse({ type: CmsPostDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_EDIT_CONFLICT' })
  restore(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('revisionId', ParseUUIDPipe) revisionId: string,
    @Body() dto: RestoreRevisionDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.posts.restore(id, revisionId, dto.version, me.userId);
  }

  @Post(':id/preview')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A link that shows the post on the site, as a draft too (an hour)' })
  @ApiOkResponse({ type: PreviewLinkDto })
  @ApiNotFoundResponse()
  preview(@Param('id', ParseUUIDPipe) id: string) {
    return this.posts.preview(id);
  }
}
