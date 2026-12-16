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
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  CmsCategoryDto,
  CmsCategoryFilterDto,
  CmsCategoryLookupDto,
  CmsCategoryLookupQueryDto,
  CreateCmsCategoryDto,
  UpdateCmsCategoryDto,
} from './dto/category.dto';
import {
  CMS_CATEGORIES_SERVICE,
  type ICmsCategoriesService,
} from './interfaces/categories.service.interface';

const P = PERMISSIONS.cmsCategories;

@ApiTags('cms')
@Controller('cms/categories')
export class CmsCategoriesController {
  constructor(@Inject(CMS_CATEGORIES_SERVICE) private readonly categories: ICmsCategoriesService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'List post categories, with how many posts each holds' })
  @ApiPaginatedResponse(CmsCategoryDto)
  list(@Query() q: CmsCategoryFilterDto) {
    return this.categories.list(q);
  }

  @Get('lookup')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Pick a category: 15 per page, search, includeIds, a language' })
  @ApiPaginatedResponse(CmsCategoryLookupDto)
  lookup(@Query() q: CmsCategoryLookupQueryDto) {
    return this.categories.lookup(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A category' })
  @ApiOkResponse({ type: CmsCategoryDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.get(id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Add a category' })
  @ApiCreatedResponse({ type: CmsCategoryDto })
  @ApiConflictResponse({ description: 'CMS_SLUG_TAKEN' })
  create(@Body() dto: CreateCmsCategoryDto) {
    return this.categories.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a category' })
  @ApiOkResponse({ type: CmsCategoryDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_SLUG_TAKEN' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCmsCategoryDto) {
    return this.categories.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a category no post is filed under' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_CATEGORY_IN_USE' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.remove(id);
  }
}
