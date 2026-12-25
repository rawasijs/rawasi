import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CampaignOptionDto,
  CampaignReportQueryDto,
  CampaignResultsDto,
  MarketingReportDto,
  ReportQueryDto,
} from '../dto/report.dto';

export const MARKETING_REPORT_SERVICE = Symbol('MARKETING_REPORT_SERVICE');

export interface IMarketingReportService {
  report(q: ReportQueryDto): Promise<MarketingReportDto>;
  /** The campaigns that brought or cost anything in the period, each with its channels. */
  campaigns(q: ListQuery<CampaignReportQueryDto>): Promise<Paginated<CampaignResultsDto>>;
  /** The campaigns pages and bills name, to pick one rather than write it another way. */
  lookup(q: ListQuery<LookupQueryDto>): Promise<Paginated<CampaignOptionDto>>;
}
