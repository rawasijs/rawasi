import { campaignKey } from '@rawasi/marketing';
import type { ICountsRepository } from './interfaces/counts.repository.interface';

export interface KnownCampaign {
  /** As people call it. */
  name: string;
  /** The pages made for it. */
  pages: { id: string; title: string }[];
}

/**
 * The campaigns pages and bills name, by their `campaignKey` (what their links carry), the newest
 * first: a page's word for one before a bill's.
 */
export async function campaignNames(
  repo: Pick<ICountsRepository, 'campaignPages' | 'spentCampaigns'>,
): Promise<Map<string, KnownCampaign>> {
  const [pages, spent] = await Promise.all([repo.campaignPages(), repo.spentCampaigns()]);
  const names = new Map<string, KnownCampaign>();
  for (const { campaign, id, title } of pages) {
    const key = campaignKey(campaign);
    const known = names.get(key);
    if (known) known.pages.push({ id, title });
    else names.set(key, { name: campaign, pages: [{ id, title }] });
  }
  for (const name of spent) {
    const key = campaignKey(name);
    if (!names.has(key)) names.set(key, { name, pages: [] });
  }
  return names;
}
