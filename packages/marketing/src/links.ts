import { cutText } from '@rawasi/shared';
import { SOURCE_LIMITS } from './source';

/** Where a campaign's visitors may come from: what its link says (`utm_source`, `utm_medium`). */
export const CAMPAIGN_LINKS = {
  snapchat: { source: 'snapchat', medium: 'paid_social' },
  tiktok: { source: 'tiktok', medium: 'paid_social' },
  instagram: { source: 'instagram', medium: 'paid_social' },
  x: { source: 'x', medium: 'paid_social' },
  google: { source: 'google', medium: 'cpc' },
  whatsapp: { source: 'whatsapp', medium: 'message' },
  influencer: { source: 'influencer', medium: 'referral' },
  print: { source: 'print', medium: 'qr' },
} as const;
export type CampaignLinkKey = keyof typeof CAMPAIGN_LINKS;
export const CAMPAIGN_LINK_KEYS = Object.keys(CAMPAIGN_LINKS) as readonly CampaignLinkKey[];

/** A campaign's name as an address carries it: one word, as Google Analytics groups it. */
export const campaignWord = (name: string): string => name.trim().replace(/\s+/g, '-');

/** That word as people read it: «عرض الصيف», where the address says `عرض-الصيف`. */
export const campaignName = (word: string): string => word.replace(/-+/g, ' ').trim();

/**
 * How two names of one campaign are found to be one: «Summer Sale» as it was typed with its bill is
 * `summer-sale`, as its link says it. What it cost and what it brought are joined by this.
 */
export const campaignKey = (name: string | null | undefined): string =>
  cutText(campaignWord(name ?? '').toLowerCase(), SOURCE_LIMITS.utmCampaign);

/** A page's address for one place it is shared in: visits and requests are counted under it. */
export function campaignLink(url: string, place: CampaignLinkKey, campaign: string): string {
  const { source, medium } = CAMPAIGN_LINKS[place];
  const link = new URL(url);
  link.searchParams.set('utm_source', source);
  link.searchParams.set('utm_medium', medium);
  const word = campaignWord(campaign);
  if (word) link.searchParams.set('utm_campaign', word);
  return link.href;
}
