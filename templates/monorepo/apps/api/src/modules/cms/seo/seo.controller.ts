import { Body, Controller, Get, Inject, Put, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsSeoHealthDto, CmsSeoQueryDto, CmsSeoSettingsDto } from './dto/seo.dto';
import { CMS_SEO_SERVICE, type ICmsSeoService } from './interfaces/seo.service.interface';

@ApiTags('cms')
@Controller('cms/seo')
export class CmsSeoController {
  constructor(@Inject(CMS_SEO_SERVICE) private readonly seo: ICmsSeoService) {}

  @Get('health')
  @RequirePermissions(PERMISSIONS.cmsPages.view)
  @ApiOperation({ summary: 'How each published page and post does in search, the weakest first' })
  @ApiOkResponse({ type: CmsSeoHealthDto })
  health(@Query() q: CmsSeoQueryDto) {
    return this.seo.health(q);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.cmsSettings.view)
  @ApiOperation({ summary: 'The site’s search settings: title pattern, verification, analytics' })
  @ApiOkResponse({ type: CmsSeoSettingsDto })
  settings() {
    return this.seo.settings();
  }

  @Put()
  @RequirePermissions(PERMISSIONS.cmsSettings.update)
  @ApiOperation({ summary: 'Save the site’s search settings (all of them)' })
  @ApiOkResponse({ type: CmsSeoSettingsDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR on a code that is not one' })
  update(@Body() dto: CmsSeoSettingsDto) {
    return this.seo.update(dto);
  }
}
