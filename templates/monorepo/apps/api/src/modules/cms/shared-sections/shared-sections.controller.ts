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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentPrincipal,
  RequireAnyPermission,
  RequirePermissions,
  type Principal,
} from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  CmsSharedSectionDto,
  CmsSharedSectionFilterDto,
  CmsSharedSectionLookupDto,
  CmsSharedSectionLookupQueryDto,
  CmsSharedSectionSummaryDto,
  CreateCmsSharedSectionDto,
  UpdateCmsSharedSectionDto,
} from './dto/shared-section.dto';
import {
  CMS_SHARED_SECTIONS_SERVICE,
  type ICmsSharedSectionsService,
} from './interfaces/shared-sections.service.interface';

const P = PERMISSIONS.cmsSharedSections;
/** Whoever writes a page puts one on it, and sees it there. */
const READERS = [P.view, PERMISSIONS.cmsPages.view, PERMISSIONS.cmsPosts.view];

@ApiTags('cms')
@Controller('cms/shared-sections')
export class CmsSharedSectionsController {
  constructor(
    @Inject(CMS_SHARED_SECTIONS_SERVICE) private readonly sections: ICmsSharedSectionsService,
  ) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The sections kept once for many pages, by name (search, language)' })
  @ApiPaginatedResponse(CmsSharedSectionSummaryDto)
  list(@Query() q: CmsSharedSectionFilterDto) {
    return this.sections.list(q);
  }

  @Get('lookup')
  @RequireAnyPermission(...READERS)
  @ApiOperation({ summary: 'Pick a shared section: 15 per page, search, includeIds, a language' })
  @ApiPaginatedResponse(CmsSharedSectionLookupDto)
  lookup(@Query() q: CmsSharedSectionLookupQueryDto) {
    return this.sections.lookup(q);
  }

  @Get(':id')
  @RequireAnyPermission(...READERS)
  @ApiOperation({ summary: 'A shared section, with its files and what shows it' })
  @ApiOkResponse({ type: CmsSharedSectionDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.sections.get(id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Keep a section once, for pages to show by its name' })
  @ApiCreatedResponse({ type: CmsSharedSectionDto })
  @ApiBadRequestResponse({ description: 'CMS_BLOCK_INVALID on blocks.0' })
  create(@Body() dto: CreateCmsSharedSectionDto, @CurrentPrincipal() me: Principal) {
    return this.sections.create(dto, me.userId);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a shared section, on every page that shows it, at once' })
  @ApiOkResponse({ type: CmsSharedSectionDto })
  @ApiBadRequestResponse({ description: 'CMS_BLOCK_INVALID on blocks.0' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_EDIT_CONFLICT' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCmsSharedSectionDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.sections.update(id, dto, me.userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a shared section nothing shows' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_IN_USE, what shows it in meta.uses' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.sections.remove(id);
  }
}
