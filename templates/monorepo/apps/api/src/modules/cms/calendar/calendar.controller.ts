import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentPrincipal, RequireAnyPermission, type Principal } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsCalendarEntryDto, CmsCalendarQueryDto, ENTRY_KINDS } from './dto/calendar.dto';
import {
  CMS_CALENDAR_SERVICE,
  type ICmsCalendarService,
} from './interfaces/calendar.service.interface';

const VIEW = { page: PERMISSIONS.cmsPages.view, post: PERMISSIONS.cmsPosts.view } as const;

@ApiTags('cms')
@Controller('cms/calendar')
export class CmsCalendarController {
  constructor(@Inject(CMS_CALENDAR_SERVICE) private readonly calendar: ICmsCalendarService) {}

  @Get()
  @RequireAnyPermission(VIEW.page, VIEW.post)
  @ApiOperation({
    summary: 'Pages and posts (those I may see) by the day they went out, or will',
  })
  @ApiOkResponse({ type: [CmsCalendarEntryDto] })
  @ApiBadRequestResponse()
  between(@Query() q: CmsCalendarQueryDto, @CurrentPrincipal() me: Principal) {
    const kinds = ENTRY_KINDS.filter((k) => me.isAdmin || me.permissions?.includes(VIEW[k]));
    return this.calendar.between(q, kinds);
  }
}
