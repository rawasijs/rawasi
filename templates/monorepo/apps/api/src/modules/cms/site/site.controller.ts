import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiExtraModels,
  ApiExcludeEndpoint,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Public } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { contentDisposition } from '@rawasi/storage';
import { BLOCK_DTOS } from '../common/content.dto';
import { CreateCmsMessageDto } from '../messages/dto/message.dto';
import {
  CMS_MESSAGES_SERVICE,
  type ICmsMessagesService,
} from '../messages/interfaces/messages.service.interface';
import {
  CMS_REDIRECTS_SERVICE,
  type ICmsRedirectsService,
} from '../redirects/interfaces/redirects.service.interface';
import {
  FeedItemDto,
  HomeDto,
  PostCardDto,
  PreviewDto,
  PublicCategoryDto,
  PublicPageDto,
  PublicPostDto,
  RedirectTargetDto,
  SearchHitDto,
  SiteDto,
  SiteLocaleQueryDto,
  SitemapEntryDto,
  SitePostsQueryDto,
  SitePreviewQueryDto,
  SiteRedirectQueryDto,
  SiteSearchQueryDto,
} from './dto/site.dto';
import { CMS_SITE_SERVICE, type ICmsSiteService } from './interfaces/site.service.interface';

/** Contact messages per address a minute (the site's server forwards them: keep it modest). */
export const CONTACT_LIMIT = { default: { limit: 20, ttl: 60_000 } };

/**
 * The public site's API: no sign-in (`@Public`) and no per-address limit on reading (the site's
 * server makes every visitor's calls; put a cache or a CDN in front), only published content.
 */
@ApiExtraModels(...BLOCK_DTOS)
@ApiTags('site')
@Public()
@SkipThrottle()
@Controller('site')
export class CmsSiteController {
  constructor(
    @Inject(CMS_SITE_SERVICE) private readonly site: ICmsSiteService,
    @Inject(CMS_MESSAGES_SERVICE) private readonly messages: ICmsMessagesService,
    @Inject(CMS_REDIRECTS_SERVICE) private readonly redirects: ICmsRedirectsService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'The site’s name, lines, logo, contact, accounts and menus, in a language',
  })
  @ApiOkResponse({ type: SiteDto })
  details(@Query() q: SiteLocaleQueryDto) {
    return this.site.details(q.locale);
  }

  @Get('home')
  @ApiOperation({ summary: 'The home page: the page set for it, featured and latest posts' })
  @ApiOkResponse({ type: HomeDto })
  home(@Query() q: SiteLocaleQueryDto) {
    return this.site.home(q.locale);
  }

  @Get('pages/:slug')
  @ApiOperation({ summary: 'A published page by its slug' })
  @ApiOkResponse({ type: PublicPageDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND; CMS_MOVED: send the visitor to meta.slug' })
  page(@Param('slug') slug: string, @Query() q: SiteLocaleQueryDto) {
    return this.site.page(q.locale, slug);
  }

  @Get('posts')
  @ApiOperation({ summary: 'Published posts, newest first (a category’s slug, a tag)' })
  @ApiPaginatedResponse(PostCardDto)
  posts(@Query() q: SitePostsQueryDto) {
    return this.site.posts(q);
  }

  @Get('posts/:slug')
  @ApiOperation({ summary: 'A published post by its slug, with related posts' })
  @ApiOkResponse({ type: PublicPostDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND; CMS_MOVED: send the visitor to meta.slug' })
  post(@Param('slug') slug: string, @Query() q: SiteLocaleQueryDto) {
    return this.site.post(q.locale, slug);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Post categories in a language, with their published posts counted' })
  @ApiOkResponse({ type: [PublicCategoryDto] })
  categories(@Query() q: SiteLocaleQueryDto) {
    return this.site.categories(q.locale);
  }

  @Get('search')
  @ApiOperation({ summary: 'Search published pages, then posts (Arabic spellings matched)' })
  @ApiPaginatedResponse(SearchHitDto)
  search(@Query() q: SiteSearchQueryDto) {
    return this.site.search(q);
  }

  @Get('sitemap')
  @ApiOperation({ summary: 'Every published address with its languages, for the sitemap' })
  @ApiOkResponse({ type: [SitemapEntryDto] })
  sitemap() {
    return this.site.sitemap();
  }

  @Get('feed')
  @ApiOperation({ summary: 'The newest posts with their bodies as HTML, for the RSS feed' })
  @ApiOkResponse({ type: [FeedItemDto] })
  feed(@Query() q: SiteLocaleQueryDto) {
    return this.site.feed(q.locale);
  }

  @Get('redirect')
  @ApiOperation({ summary: 'Where an old address leads (a redirect added in the admin)' })
  @ApiOkResponse({ type: RedirectTargetDto })
  @ApiNotFoundResponse()
  async redirect(@Query() q: SiteRedirectQueryDto): Promise<RedirectTargetDto> {
    const to = await this.redirects.resolve(q.path);
    if (!to) throw new NotFoundException();
    return { to };
  }

  @Get('preview')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'What a preview link shows: a page or a post as it is now, drafts too' })
  @ApiOkResponse({ type: PreviewDto })
  @ApiNotFoundResponse({ description: 'CMS_PREVIEW_INVALID' })
  preview(@Query() q: SitePreviewQueryDto) {
    return this.site.preview(q.token);
  }

  @Post('messages')
  @SkipThrottle({ default: false })
  @Throttle(CONTACT_LIMIT)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Send a message from the contact form (an email or a mobile to answer)',
  })
  @ApiAcceptedResponse()
  @ApiTooManyRequestsResponse()
  message(@Body() dto: CreateCmsMessageDto) {
    return this.messages.receive(dto);
  }

  /** A library file, by its key: images and PDFs, cached for a year (keys never change). */
  @Get('media/*key')
  @ApiExcludeEndpoint()
  async media(
    @Param('key') key: string | string[],
    @Req() req: { headers: Record<string, string | string[] | undefined> },
    @Res({ passthrough: true })
    res: { setHeader(name: string, value: string): void; status(code: number): void },
  ): Promise<StreamableFile | undefined> {
    const file = await this.site.file(Array.isArray(key) ? key.join('/') : key);
    if (!file) throw new NotFoundException();
    const etag = `"${file.sha256}"`;
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', etag);
    // Shown by the site and the admin from their own origins; never run as a page.
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    );
    if (req.headers['if-none-match'] === etag) {
      res.status(HttpStatus.NOT_MODIFIED);
      return undefined;
    }
    return new StreamableFile(file.body, {
      type: file.mime,
      length: file.body.byteLength,
      disposition: contentDisposition(file.name, 'inline'),
    });
  }
}
