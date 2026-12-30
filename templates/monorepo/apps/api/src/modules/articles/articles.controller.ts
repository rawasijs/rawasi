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
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, PaginationQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../common/permissions';
import { BLOCK_DTOS } from '../cms/common/content.dto';
import {
  ArticleDetailDto,
  ArticleDto,
  ArticleFilterDto,
  ArticlePlanDto,
  ArticleSourceDto,
  CreateArticleSourceDto,
  RewriteArticleDto,
  SaveArticlePlanDto,
  UpdateArticleSourceDto,
  WriteArticleDto,
} from './dto/articles.dto';
import { ARTICLES_SERVICE, type IArticlesService } from './interfaces/articles.interface';

const P = PERMISSIONS.cmsArticles;
/** Publishing an article is publishing a post. */
const DECIDE = [P.view, PERMISSIONS.cmsPosts.publish] as const;

/**
 * The articles that write themselves. What changes the plan, or asks the model for one, needs a key
 * only people hold.
 */
@ApiExtraModels(...BLOCK_DTOS)
@ApiTags('articles')
@Controller('cms/articles')
export class ArticlesController {
  constructor(@Inject(ARTICLES_SERVICE) private readonly articles: IArticlesService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The articles the model wrote, by state, the newest first' })
  @ApiPaginatedResponse(ArticleDto)
  list(@Query() q: ArticleFilterDto) {
    return this.articles.list(q);
  }

  @Get('plan')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'When and how they are written, and what stops them' })
  @ApiOkResponse({ type: ArticlePlanDto })
  plan() {
    return this.articles.plan();
  }

  @Put('plan')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Set the days, the instructions, and whether each waits for approval' })
  @ApiOkResponse({ type: ArticlePlanDto })
  @ApiBadRequestResponse({ description: 'NOT_FOUND (categoryId, categoryEnId, authorId)' })
  savePlan(@Body() dto: SaveArticlePlanDto) {
    return this.articles.savePlan(dto);
  }

  @Get('sources')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Where ideas come from besides the site’s own data' })
  @ApiPaginatedResponse(ArticleSourceDto)
  sources(@Query() q: PaginationQueryDto) {
    return this.articles.sources(q);
  }

  @Post('sources')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Add a link or a list of topics; it is read in the background' })
  @ApiCreatedResponse({ type: ArticleSourceDto })
  @ApiBadRequestResponse({ description: 'ADDRESS_NOT_ALLOWED' })
  addSource(@Body() dto: CreateArticleSourceDto) {
    return this.articles.addSource(dto);
  }

  @Patch('sources/:id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a source, or switch it on or off' })
  @ApiOkResponse({ type: ArticleSourceDto })
  @ApiNotFoundResponse()
  @ApiBadRequestResponse({ description: 'ADDRESS_NOT_ALLOWED' })
  updateSource(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateArticleSourceDto) {
    return this.articles.updateSource(id, dto);
  }

  @Delete('sources/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Remove a source; what was written from it stays' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  removeSource(@Param('id', ParseUUIDPipe) id: string) {
    return this.articles.removeSource(id);
  }

  @Post('sources/:id/read')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Read a source again now, in the background' })
  @ApiOkResponse({ type: ArticleSourceDto })
  @ApiNotFoundResponse()
  readSource(@Param('id', ParseUUIDPipe) id: string) {
    return this.articles.readSource(id);
  }

  @Post('write')
  @RequirePermissions(P.write)
  @ApiOperation({ summary: 'Write one now, on a topic or on the next idea' })
  @ApiCreatedResponse({ type: ArticleDto })
  @ApiServiceUnavailableResponse({ description: 'AI_DISABLED' })
  @ApiTooManyRequestsResponse({ description: 'ARTICLES_ENOUGH, AI_LIMIT_REACHED' })
  write(@Body() dto: WriteArticleDto) {
    return this.articles.write(dto);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'An article whole, with its translation' })
  @ApiOkResponse({ type: ArticleDetailDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.articles.get(id);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(...DECIDE)
  @ApiOperation({ summary: 'Approve an article: it and its translation are published' })
  @ApiOkResponse({ type: ArticleDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ARTICLE_NOT_WAITING, ARTICLE_BEING_WRITTEN' })
  publish(@Param('id', ParseUUIDPipe) id: string) {
    return this.articles.publish(id);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(...DECIDE)
  @ApiOperation({ summary: 'Reject an article: its post is archived, never published' })
  @ApiOkResponse({ type: ArticleDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'ARTICLE_NOT_WAITING, ARTICLE_BEING_WRITTEN' })
  reject(@Param('id', ParseUUIDPipe) id: string) {
    return this.articles.reject(id);
  }

  @Post(':id/rewrite')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(P.write)
  @ApiOperation({ summary: 'Write it again, with a note on what to change' })
  @ApiOkResponse({ type: ArticleDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({
    description: 'ARTICLE_NOT_WAITING, ARTICLE_BEING_WRITTEN',
  })
  @ApiServiceUnavailableResponse({ description: 'AI_DISABLED' })
  @ApiTooManyRequestsResponse({ description: 'ARTICLES_ENOUGH, AI_LIMIT_REACHED' })
  rewrite(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RewriteArticleDto) {
    return this.articles.rewrite(id, dto);
  }
}
