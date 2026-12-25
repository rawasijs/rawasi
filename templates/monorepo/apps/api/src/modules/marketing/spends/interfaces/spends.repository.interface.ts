import type { MarketingChannel } from '@rawasi/marketing';
import type { Db } from '../../../../database/prisma.service';
import type { MarketingSpendDto } from '../dto/spend.dto';

export const MARKETING_SPENDS_REPOSITORY = Symbol('MARKETING_SPENDS_REPOSITORY');

export type SpendData = Omit<MarketingSpendDto, 'id' | 'createdAt' | 'updatedAt'>;

export interface IMarketingSpendsRepository {
  findPage(
    q: { search?: string; channel?: MarketingChannel; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: MarketingSpendDto[]; total: number }>;
  findById(id: string, db?: Db): Promise<MarketingSpendDto | null>;
  create(data: SpendData, db?: Db): Promise<MarketingSpendDto>;
  update(id: string, data: Partial<SpendData>, db?: Db): Promise<MarketingSpendDto>;
  delete(id: string, db?: Db): Promise<void>;
}
