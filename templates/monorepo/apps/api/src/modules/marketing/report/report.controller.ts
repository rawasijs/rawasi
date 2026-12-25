import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireAnyPermission, RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, LookupQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  CampaignOptionDto,
  CampaignReportQueryDto,
  CampaignResultsDto,
  MarketingReportDto,
  ReportQueryDto,
} from './dto/report.dto';
import {
  MARKETING_REPORT_SERVICE,
  type IMarketingReportService,
} from './interfaces/report.service.interface';

@ApiTags('marketing')
@Controller('marketing')
export class MarketingReportController {
  constructor(
    @Inject(MARKETING_REPORT_SERVICE) private readonly reports: IMarketingReportService,
  ) {}

  @Get('report')
  @RequirePermissions(PERMISSIONS.marketing.view)
  @ApiOperation({
    summary: 'What marketing cost and brought in a period: its days, its channels, the one before',
  })
  @ApiOkResponse({ type: MarketingReportDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR: backwards, or longer than a year' })
  report(@Query() q: ReportQueryDto) {
    return this.reports.report(q);
  }

  @Get('campaigns')
  @RequirePermissions(PERMISSIONS.marketing.view)
  @ApiOperation({ summary: 'What each campaign cost and brought in a period, by channel' })
  @ApiPaginatedResponse(CampaignResultsDto)
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR: backwards, or longer than a year' })
  campaigns(@Query() q: CampaignReportQueryDto) {
    return this.reports.campaigns(q);
  }

  /** Asked where a campaign is named: on its page, on a bill, in the report. */
  @Get('campaigns/lookup')
  @RequireAnyPermission(
    PERMISSIONS.marketing.view,
    PERMISSIONS.marketingSpends.view,
    PERMISSIONS.cmsPages.view,
  )
  @ApiOperation({ summary: 'Pick a campaign pages or bills name: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(CampaignOptionDto)
  lookup(@Query() q: LookupQueryDto) {
    return this.reports.lookup(q);
  }
}
