import { Body, Controller, Get, Inject, Param, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { SUPPORTED_LOCALES } from '@rawasi/shared';
import { PERMISSIONS } from '../../../common/permissions';
import { MENU_KEYS } from '../common/cms.constants';
import { CmsMenuDto, CmsMenuParamsDto, UpdateCmsMenuDto } from './dto/menu.dto';
import { CMS_MENUS_SERVICE, type ICmsMenusService } from './interfaces/menus.service.interface';

@ApiTags('cms')
@Controller('cms/menus')
export class CmsMenusController {
  constructor(@Inject(CMS_MENUS_SERVICE) private readonly menus: ICmsMenusService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsMenus.view)
  @ApiOperation({ summary: 'Every menu (header, footer) in every language, empty ones too' })
  @ApiOkResponse({ type: [CmsMenuDto] })
  list() {
    return this.menus.list();
  }

  @Put(':key/:locale')
  @RequirePermissions(PERMISSIONS.cmsMenus.update)
  @ApiOperation({ summary: 'Save a menu’s links' })
  @ApiParam({ name: 'key', enum: [...MENU_KEYS] })
  @ApiParam({ name: 'locale', enum: [...SUPPORTED_LOCALES] })
  @ApiOkResponse({ type: CmsMenuDto })
  @ApiBadRequestResponse({ description: 'CMS_MENU_INVALID' })
  update(@Param() at: CmsMenuParamsDto, @Body() dto: UpdateCmsMenuDto) {
    return this.menus.update(at, dto);
  }
}
