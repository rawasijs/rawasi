import { Readable } from 'node:stream';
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
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiExtraModels,
  ApiExcludeEndpoint,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiProperty,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Public } from '@rawasi/nest-auth';
import { IndexNow } from '../seo/indexnow/indexnow';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
// rawasi:feature marketing
import { namedVisitor, type IncomingRequest } from '@rawasi/server';
// rawasi:end marketing
import { contentDisposition } from '@rawasi/storage';
// rawasi:feature marketing
import { ENV, type Env } from '../../../config/env';
// rawasi:end marketing
import { BLOCK_DTOS } from '../common/content.dto';
import { PublicFormDto, SendCmsFormDto } from '../forms/dto/form.dto';
import {
  CMS_FORMS_SERVICE,
  type ICmsFormsService,
} from '../forms/interfaces/forms.service.interface';
import { CmsMessageReceivedDto, CreateCmsMessageDto } from '../messages/dto/message.dto';
import {
  CMS_MESSAGES_SERVICE,
  type ICmsMessagesService,
} from '../messages/interfaces/messages.service.interface';
import { RecordMissingPathDto } from '../missing/dto/missing.dto';
import {
  CMS_MISSING_SERVICE,
  type ICmsMissingService,
} from '../missing/interfaces/missing.service.interface';
import {
  CMS_REDIRECTS_SERVICE,
  type ICmsRedirectsService,
} from '../redirects/interfaces/redirects.service.interface';
import {
  FeedItemDto,
  HomeDto,
  PageCardDto,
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
import { RecordSiteVisitDto } from '../visits/dto/visits.dto';
import {
  CMS_VISITS_SERVICE,
  type ICmsVisitsService,
} from '../visits/interfaces/visits.service.interface';
import { CMS_SITE_SERVICE, type ICmsSiteService } from './interfaces/site.service.interface';

/** Contact messages one visitor may send a minute (all of them together without SITE_API_KEY). */
export const CONTACT_LIMIT = { default: { limit: 10, ttl: 60_000 } };

/** Pages seen, and addresses asked for in vain, counted for one address a minute. */
export const COUNT_LIMIT = { default: { limit: 300, ttl: 60_000 } };

/** The key search engines check the site's IndexNow announcements by. */
export class IndexNowKeyDto {
  @ApiProperty({ example: '0123456789abcdef0123456789abcdef' }) key: string;
}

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
    @Inject(CMS_FORMS_SERVICE) private readonly forms: ICmsFormsService,
    @Inject(CMS_MESSAGES_SERVICE) private readonly messages: ICmsMessagesService,
    @Inject(CMS_MISSING_SERVICE) private readonly missing: ICmsMissingService,
    @Inject(CMS_REDIRECTS_SERVICE) private readonly redirects: ICmsRedirectsService,
    @Inject(CMS_VISITS_SERVICE) private readonly visits: ICmsVisitsService,
    private readonly indexNow: IndexNow,
    // rawasi:feature marketing
    @Inject(ENV) private readonly env: Env,
    // rawasi:end marketing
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

  @Get('pages')
  @ApiOperation({
    summary: 'The published pages of a language, but the home page and those out of search',
  })
  @ApiOkResponse({ type: [PageCardDto] })
  pages(@Query() q: SiteLocaleQueryDto) {
    return this.site.pages(q.locale);
  }

  @Get('sitemap')
  @ApiOperation({ summary: 'Every published address with its languages, for the sitemap' })
  @ApiOkResponse({ type: [SitemapEntryDto] })
  sitemap() {
    return this.site.sitemap();
  }

  @Get('indexnow')
  @ApiOperation({
    summary:
      'The site’s IndexNow key, which it answers at /indexnow.txt (404 while IndexNow is off)',
  })
  @ApiOkResponse({ type: IndexNowKeyDto })
  async indexNowKey(): Promise<IndexNowKeyDto> {
    const key = await this.indexNow.key();
    if (!key) throw new NotFoundException();
    return { key };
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

  @Post('missing')
  @SkipThrottle({ default: false })
  @Throttle(COUNT_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'An address the site does not have was asked for: counted, nothing about who asked',
  })
  @ApiNoContentResponse()
  notFound(@Body() dto: RecordMissingPathDto) {
    return this.missing.record(dto);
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
  @ApiAcceptedResponse({ type: CmsMessageReceivedDto })
  @ApiTooManyRequestsResponse()
  message(
    @Body() dto: CreateCmsMessageDto,
    // rawasi:feature marketing
    @Req() req: IncomingRequest,
    // rawasi:end marketing
  ) {
    return this.messages.receive(
      dto,
      // rawasi:feature marketing
      namedVisitor(req, this.env.SITE_API_KEY),
      // rawasi:end marketing
    );
  }

  @Get('forms/:id')
  @ApiOperation({ summary: 'A form the staff built, in a language: for the contact page' })
  @ApiOkResponse({ type: PublicFormDto })
  @ApiNotFoundResponse()
  form(@Param('id', ParseUUIDPipe) id: string, @Query() q: SiteLocaleQueryDto) {
    return this.site.form(id, q.locale);
  }

  @Post('forms/:id')
  @SkipThrottle({ default: false })
  @Throttle(CONTACT_LIMIT)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Send the answers of a form the staff built' })
  @ApiAcceptedResponse({ type: CmsMessageReceivedDto })
  @ApiBadRequestResponse({ description: 'CMS_ANSWER_INVALID on answers.<id>, why in meta.reason' })
  @ApiNotFoundResponse()
  @ApiTooManyRequestsResponse()
  answer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendCmsFormDto,
    // rawasi:feature marketing
    @Req() req: IncomingRequest,
    // rawasi:end marketing
  ) {
    return this.forms.receive(
      id,
      dto,
      // rawasi:feature marketing
      namedVisitor(req, this.env.SITE_API_KEY),
      // rawasi:end marketing
    );
  }

  @Post('visits')
  @SkipThrottle({ default: false })
  @Throttle(COUNT_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'A page of the site was seen: counted for the day, nothing about who' })
  @ApiNoContentResponse()
  visited(@Body() dto: RecordSiteVisitDto) {
    return this.visits.record(dto.isNew);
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
    const range = req.headers.range;
    const file = await this.site.file(
      Array.isArray(key) ? key.join('/') : key,
      Array.isArray(range) ? undefined : range,
    );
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
    // A browser plays a film a part at a time (Safari plays no other way).
    res.setHeader('Accept-Ranges', 'bytes');
    if (file.part) {
      res.status(HttpStatus.PARTIAL_CONTENT);
      res.setHeader('Content-Range', `bytes ${file.part.start}-${file.part.end}/${file.size}`);
    }
    const { body } = file;
    return new StreamableFile(body instanceof Uint8Array ? Readable.from([body]) : body, {
      type: file.mime,
      length: file.part ? file.part.end - file.part.start + 1 : file.size,
      disposition: contentDisposition(file.name, 'inline'),
    });
  }
}
