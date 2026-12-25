import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsChecklistDto } from './checklist.dto';
import { CMS_CHECKLIST_SERVICE, type ICmsChecklistService } from './checklist.service';

@ApiTags('cms')
@Controller('cms/checklist')
export class CmsChecklistController {
  constructor(@Inject(CMS_CHECKLIST_SERVICE) private readonly checklist: ICmsChecklistService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsSettings.view)
  @ApiOperation({ summary: 'What the site still lacks: a logo, a menu, links that open, English…' })
  @ApiOkResponse({ type: CmsChecklistDto })
  get() {
    return this.checklist.get();
  }
}
