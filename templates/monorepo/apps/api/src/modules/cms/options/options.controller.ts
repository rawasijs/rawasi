import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsOptionsDto } from './dto/options.dto';
import {
  CMS_OPTIONS_SERVICE,
  type ICmsOptionsService,
} from './interfaces/options.service.interface';

@ApiTags('cms')
@Controller('cms/options')
export class CmsOptionsController {
  constructor(@Inject(CMS_OPTIONS_SERVICE) private readonly options: ICmsOptionsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsSettings.view)
  @ApiOperation({ summary: 'The site’s options: its own pages, its buttons, the closed sign' })
  @ApiOkResponse({ type: CmsOptionsDto })
  get() {
    return this.options.get();
  }

  @Put()
  @RequirePermissions(PERMISSIONS.cmsSettings.update)
  @ApiOperation({ summary: 'Save the site’s options (all of them); the site follows at once' })
  @ApiOkResponse({ type: CmsOptionsDto })
  update(@Body() dto: CmsOptionsDto) {
    return this.options.update(dto);
  }
}
