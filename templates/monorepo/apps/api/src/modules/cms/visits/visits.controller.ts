import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsVisitsDto, CmsVisitsQueryDto } from './dto/visits.dto';
import { CMS_VISITS_SERVICE, type ICmsVisitsService } from './interfaces/visits.service.interface';

@ApiTags('cms')
@Controller('cms/visits')
export class CmsVisitsController {
  constructor(@Inject(CMS_VISITS_SERVICE) private readonly visits: ICmsVisitsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsPages.view)
  @ApiOperation({ summary: 'How often the site was visited, day by day, and the period before' })
  @ApiOkResponse({ type: CmsVisitsDto })
  summary(@Query() q: CmsVisitsQueryDto) {
    return this.visits.summary(q.days);
  }
}
