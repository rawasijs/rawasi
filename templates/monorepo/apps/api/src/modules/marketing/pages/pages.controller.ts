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
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  CreateMarketingPageDto,
  MarketingPageDto,
  MarketingPageFilterDto,
  MarketingPagePeriodDto,
  MarketingPageReportDto,
  MarketingPageRowDto,
  MarketingTemplateDto,
  MarketingTemplatesQueryDto,
  UpdateMarketingPageDto,
} from './dto/page.dto';
import {
  MARKETING_PAGES_SERVICE,
  type IMarketingPagesService,
} from './interfaces/pages.service.interface';

/** They are pages of the site: whoever writes those writes these. */
const P = PERMISSIONS.cmsPages;

/** Campaigns' pages. Writing, publishing and deleting one is `/cms/pages/:id`. */
@ApiTags('marketing')
@Controller('marketing/pages')
export class MarketingPagesController {
  constructor(@Inject(MARKETING_PAGES_SERVICE) private readonly pages: IMarketingPagesService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'List the campaigns’ pages, each with its visits and requests' })
  @ApiPaginatedResponse(MarketingPageRowDto)
  list(@Query() q: MarketingPageFilterDto) {
    return this.pages.list(q);
  }

  @Get('templates')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What a campaign’s page starts from, each for an audience' })
  @ApiOkResponse({ type: [MarketingTemplateDto] })
  templates(@Query() q: MarketingTemplatesQueryDto) {
    return this.pages.templates(q.locale);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A campaign’s page: where it is, and what it is for' })
  @ApiOkResponse({ type: MarketingPageDto })
  @ApiNotFoundResponse({ description: 'No such page, or one of the site’s own' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.get(id);
  }

  @Get(':id/report')
  @RequirePermissions(P.view)
  @ApiOperation({
    summary: 'How a page of the site did: day by day, and what brought people to it',
  })
  @ApiOkResponse({ type: MarketingPageReportDto })
  @ApiNotFoundResponse()
  report(@Param('id', ParseUUIDPipe) id: string, @Query() q: MarketingPagePeriodDto) {
    return this.pages.report(id, q.days);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Start a campaign’s page from a template (a draft)' })
  @ApiCreatedResponse({ type: MarketingPageDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR, CMS_SLUG_INVALID' })
  @ApiConflictResponse({ description: 'CMS_SLUG_TAKEN' })
  create(@Body() dto: CreateMarketingPageDto, @CurrentPrincipal() me: Principal) {
    return this.pages.create(dto, me.userId);
  }

  @Post(':id/duplicate')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Copy a campaign’s page as a draft, for another campaign' })
  @ApiCreatedResponse({ type: MarketingPageDto })
  @ApiNotFoundResponse()
  duplicate(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.pages.duplicate(id, me.userId);
  }

  @Put(':id')
  @RequirePermissions(P.update)
  @ApiOperation({
    summary: 'Say what a page is for: its campaign and audience (any page becomes a campaign’s)',
  })
  @ApiOkResponse({ type: MarketingPageDto })
  @ApiNotFoundResponse()
  save(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateMarketingPageDto) {
    return this.pages.save(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.update)
  @ApiOperation({
    summary: 'Put a campaign’s page back among the site’s own: the page itself stays as it is',
  })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  release(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.release(id);
  }
}
