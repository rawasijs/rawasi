import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireAnyPermission } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, PaginationQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  BrokenLinkDto,
  LinkLookupQueryDto,
  LinkPathQueryDto,
  LinkSourceDto,
  LinkSourcesQueryDto,
  LinkTargetDto,
} from './dto/link.dto';
import { CMS_LINKS_SERVICE, type ICmsLinksService } from './interfaces/links.service.interface';

/** Whoever writes any part of the site links to the rest of it. */
const WRITERS = [
  PERMISSIONS.cmsPages.view,
  PERMISSIONS.cmsPosts.view,
  PERMISSIONS.cmsMenus.view,
  PERMISSIONS.cmsRedirects.view,
  PERMISSIONS.cmsLook.view,
  PERMISSIONS.cmsOptions.view,
  PERMISSIONS.cmsSeo.view,
  PERMISSIONS.cmsSettings.view,
];

@ApiTags('cms')
@Controller('cms/links')
export class CmsLinksController {
  constructor(@Inject(CMS_LINKS_SERVICE) private readonly links: ICmsLinksService) {}

  @Get()
  @RequireAnyPermission(...WRITERS)
  @ApiOperation({
    summary: 'Pick a page of the site to link to: its own pages, the CMS’s, posts, categories',
  })
  @ApiPaginatedResponse(LinkTargetDto)
  lookup(@Query() q: LinkLookupQueryDto) {
    return this.links.lookup(q);
  }

  @Get('target')
  @RequireAnyPermission(...WRITERS)
  @ApiOperation({ summary: 'What is at an address of the site, and whether visitors find it' })
  @ApiOkResponse({ type: LinkTargetDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR: not a path on the site' })
  target(@Query() q: LinkPathQueryDto) {
    return this.links.target(q.path);
  }

  @Get('sources')
  @RequireAnyPermission(...WRITERS)
  @ApiOperation({
    summary: 'What leads to an address: menus, buttons, redirects, pages and posts',
  })
  @ApiPaginatedResponse(LinkSourceDto)
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR: not a path on the site' })
  sources(@Query() q: LinkSourcesQueryDto) {
    return this.links.sources(q);
  }

  @Get('broken')
  @RequireAnyPermission(...WRITERS)
  @ApiOperation({ summary: 'The links visitors meet that open nothing, the most met first' })
  @ApiPaginatedResponse(BrokenLinkDto)
  broken(@Query() q: PaginationQueryDto) {
    return this.links.broken(q);
  }
}
