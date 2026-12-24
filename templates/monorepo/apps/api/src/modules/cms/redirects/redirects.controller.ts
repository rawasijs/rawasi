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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsRedirectDto, CreateCmsRedirectDto, UpdateCmsRedirectDto } from './dto/redirect.dto';
import {
  CMS_REDIRECTS_SERVICE,
  type ICmsRedirectsService,
} from './interfaces/redirects.service.interface';

const P = PERMISSIONS.cmsRedirects;

@ApiTags('cms')
@Controller('cms/redirects')
export class CmsRedirectsController {
  constructor(@Inject(CMS_REDIRECTS_SERVICE) private readonly redirects: ICmsRedirectsService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Old addresses and where they lead' })
  @ApiPaginatedResponse(CmsRedirectDto)
  list(@Query() q: SearchPaginationQueryDto) {
    return this.redirects.list(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A redirect' })
  @ApiOkResponse({ type: CmsRedirectDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.redirects.get(id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Send an old address on to another (301)' })
  @ApiCreatedResponse({ type: CmsRedirectDto })
  @ApiConflictResponse({ description: 'CMS_REDIRECT_TAKEN' })
  create(@Body() dto: CreateCmsRedirectDto) {
    return this.redirects.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a redirect' })
  @ApiOkResponse({ type: CmsRedirectDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_REDIRECT_TAKEN' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCmsRedirectDto) {
    return this.redirects.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a redirect' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.redirects.remove(id);
  }
}
