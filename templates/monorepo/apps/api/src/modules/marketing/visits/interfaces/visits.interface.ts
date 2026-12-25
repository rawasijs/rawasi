import type { MarketingChannel } from '@rawasi/marketing';
import type { Db } from '../../../../database/prisma.service';
import type { RecordMarketingContactDto, RecordMarketingVisitDto } from '../dto/visit.dto';

export const MARKETING_VISITS_REPOSITORY = Symbol('MARKETING_VISITS_REPOSITORY');
export const MARKETING_VISITS_SERVICE = Symbol('MARKETING_VISITS_SERVICE');

/** The counter something adds to: a day, a page, and what brought the visit. */
export interface VisitKey {
  day: string;
  /** Empty for a page that is not the CMS's own. */
  page: string;
  channel: MarketingChannel;
  /** `campaignKey`; empty for none. */
  campaign: string;
}

export type VisitCounts = Partial<Record<'started' | 'visits' | 'contacts', number>>;

export interface IMarketingVisitsRepository {
  hasPage(id: string, db?: Db): Promise<boolean>;
  /** Adds to a counter that is there; false when it is not. */
  addTo(key: VisitKey, counts: VisitCounts, db?: Db): Promise<boolean>;
  /** The counters a day has: a new campaign's is made only while they are few. */
  countOf(day: string, db?: Db): Promise<number>;
  /** Makes the counter with these, or adds them when someone made it meanwhile. */
  add(key: VisitKey, counts: VisitCounts, db?: Db): Promise<void>;
}

export interface IMarketingVisitsService {
  visited(dto: RecordMarketingVisitDto): Promise<void>;
  contacted(dto: RecordMarketingContactDto): Promise<void>;
}
