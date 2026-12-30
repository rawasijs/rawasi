import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsSettingsDto, UpdateCmsSettingsDto } from './dto/settings.dto';
import {
  CMS_SETTINGS_SERVICE,
  type ICmsSettingsService,
} from './interfaces/settings.service.interface';

@ApiTags('cms')
@Controller('cms/settings')
export class CmsSettingsController {
  constructor(@Inject(CMS_SETTINGS_SERVICE) private readonly settings: ICmsSettingsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsSettings.view)
  @ApiOperation({
    summary: 'The site’s details: name, lines, logo, home page, contact, offices, accounts',
  })
  @ApiOkResponse({ type: CmsSettingsDto })
  get() {
    return this.settings.get();
  }

  @Put()
  @RequirePermissions(PERMISSIONS.cmsSettings.update)
  @ApiOperation({
    summary:
      'Save the site’s details (all of them: what is left out is cleared, but for the logo and the offices)',
  })
  @ApiOkResponse({ type: CmsSettingsDto })
  @ApiBadRequestResponse({ description: 'NOT_FOUND (logoId, homePageId), FILE_TYPE_NOT_ALLOWED' })
  update(@Body() dto: UpdateCmsSettingsDto) {
    return this.settings.update(dto);
  }
}
