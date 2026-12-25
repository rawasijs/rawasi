import type { ListQuery } from '@rawasi/nest-common';
import type { Locale, Paginated } from '@rawasi/shared';
import type {
  UpdateMarketingPageDto,
  CreateMarketingPageDto,
  MarketingPageDto,
  MarketingPageFilterDto,
  MarketingPageReportDto,
  MarketingPageRowDto,
  MarketingTemplateDto,
} from '../dto/page.dto';

export const MARKETING_PAGES_SERVICE = Symbol('MARKETING_PAGES_SERVICE');

export interface IMarketingPagesService {
  templates(locale: Locale): MarketingTemplateDto[];
  list(q: ListQuery<MarketingPageFilterDto>): Promise<Paginated<MarketingPageRowDto>>;
  get(id: string): Promise<MarketingPageDto>;
  create(dto: CreateMarketingPageDto, userId: string): Promise<MarketingPageDto>;
  /** What it is for; a page of the site's own becomes a campaign's. */
  save(id: string, dto: UpdateMarketingPageDto): Promise<MarketingPageDto>;
  /** A copy as a draft, for another campaign: it is named after none yet. */
  duplicate(id: string, userId: string): Promise<MarketingPageDto>;
  /** Back among the site's own pages: nothing of the page itself goes. */
  release(id: string): Promise<void>;
  report(id: string, days: number): Promise<MarketingPageReportDto>;
}
