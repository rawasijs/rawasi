import type { Db } from '../../../../database/prisma.service';

export const MARKETING_PAGES_REPOSITORY = Symbol('MARKETING_PAGES_REPOSITORY');

export interface CampaignOfPage {
  campaign: string | null;
  audience: string | null;
}

/** What makes a page of the CMS a campaign's. */
export interface IMarketingPagesRepository {
  find(pageId: string, db?: Db): Promise<CampaignOfPage | null>;
  findMany(pageIds: string[], db?: Db): Promise<({ pageId: string } & CampaignOfPage)[]>;
  /** Made when it is not a campaign's yet; what is left out stays. */
  save(pageId: string, data: Partial<CampaignOfPage>, db?: Db): Promise<void>;
  /** Back among the site's own pages. */
  remove(pageId: string, db?: Db): Promise<void>;
}
