import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CreateMarketingSpendDto,
  MarketingSpendDto,
  MarketingSpendFilterDto,
  UpdateMarketingSpendDto,
} from '../dto/spend.dto';

export const MARKETING_SPENDS_SERVICE = Symbol('MARKETING_SPENDS_SERVICE');

export interface IMarketingSpendsService {
  list(q: ListQuery<MarketingSpendFilterDto>): Promise<Paginated<MarketingSpendDto>>;
  get(id: string): Promise<MarketingSpendDto>;
  create(dto: CreateMarketingSpendDto): Promise<MarketingSpendDto>;
  update(id: string, dto: UpdateMarketingSpendDto): Promise<MarketingSpendDto>;
  remove(id: string): Promise<void>;
}
