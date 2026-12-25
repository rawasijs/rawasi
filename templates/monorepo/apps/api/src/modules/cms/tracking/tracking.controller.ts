import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsTrackingDto, UpdateCmsTrackingDto } from './dto/tracking.dto';
import {
  CMS_TRACKING_SERVICE,
  type ICmsTrackingService,
} from './interfaces/tracking.service.interface';

@ApiTags('cms')
@Controller('cms/tracking')
export class CmsTrackingController {
  constructor(@Inject(CMS_TRACKING_SERVICE) private readonly tracking: ICmsTrackingService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsSettings.view)
  @ApiOperation({
    summary: 'What measures the site’s visitors: the platforms’ codes, and how visitors are asked',
  })
  @ApiOkResponse({ type: CmsTrackingDto })
  get() {
    return this.tracking.get();
  }

  @Put()
  @RequirePermissions(PERMISSIONS.cmsSettings.update)
  @ApiOperation({ summary: 'Save what measures the site’s visitors (all of it)' })
  @ApiOkResponse({ type: CmsTrackingDto })
  @ApiBadRequestResponse({
    description: 'VALIDATION_ERROR on a code that is not one, or a link the site cannot follow',
  })
  update(@Body() dto: UpdateCmsTrackingDto) {
    return this.tracking.update(dto);
  }
}
