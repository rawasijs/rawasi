import type { MarketingChannel } from '@rawasi/marketing';
import type { Db } from '../../../../database/prisma.service';
import type { Period } from '../../common/days';
import type { Counts } from '../../common/results';

export const COUNTS_REPOSITORY = Symbol('COUNTS_REPOSITORY');

/** Days, and one page's alone when it is given: then its own visits, not the site's. */
export interface CountsFilter extends Period {
  pageId?: string;
}

/** What someone came by. `channel` null: nobody said; `campaign` empty: none was named. */
export interface SourceKey {
  channel: MarketingChannel | null;
  campaign: string;
}

export interface SpendRow {
  channel: MarketingChannel;
  /** As it was typed. */
  campaign: string | null;
  startsOn: string;
  endsOn: string;
  amount: number;
  clicks: number;
}

/** Rows are added up by whoever asks: the same source or day may come back more than once. */
export interface ICountsRepository {
  bySource(q: CountsFilter, db?: Db): Promise<(SourceKey & Partial<Counts>)[]>;
  byDay(q: CountsFilter, db?: Db): Promise<({ day: string } & Partial<Counts>)[]>;
  byPage(
    pageIds: string[],
    period: Period,
    db?: Db,
  ): Promise<({ pageId: string } & Partial<Counts>)[]>;
  /** What was paid for days of the period, the whole of each. */
  spends(period: Period, db?: Db): Promise<SpendRow[]>;
  /** The pages made for a campaign, the newest first. */
  campaignPages(db?: Db): Promise<{ id: string; title: string; campaign: string }[]>;
  /** The campaigns bills name, as they were typed, the newest first, each once. */
  spentCampaigns(db?: Db): Promise<string[]>;
}
