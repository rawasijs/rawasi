import type { CmsTracking, UpdateCmsTracking } from '@starter/api-types';
import type { IconName } from '@/components/Icon';
import { localized, usually, wordsOf, type Words } from '../words';

export type TrackingCode = keyof CmsTracking['codes'];
export type ConsentMode = CmsTracking['consent']['mode'];
type Codes = Partial<Record<TrackingCode, string>>;

export interface TrackingValues {
  codes: Codes;
  consent: { mode: ConsentMode; text: Words; link: string };
}

export const valuesOf = ({ codes, consent }: CmsTracking): TrackingValues => ({
  codes: Object.fromEntries(Object.entries(codes).filter(([, code]) => code)),
  consent: { mode: consent.mode, text: wordsOf(consent.text), link: consent.link ?? '' },
});

export const bodyOf = ({ codes, consent }: TrackingValues): UpdateCmsTracking => ({
  codes,
  consent: { mode: consent.mode, text: localized(consent.text), link: consent.link || null },
});

/** The platforms, each with the codes it gives. */
export const PLATFORMS = [
  {
    key: 'google',
    icon: 'search',
    codes: ['ga4', 'gtm', 'googleAds', 'googleAdsLead', 'googleAdsContact'],
  },
  { key: 'meta', icon: 'facebook', codes: ['metaPixel'] },
  { key: 'snapchat', icon: 'snapchat', codes: ['snapPixel'] },
  { key: 'tiktok', icon: 'tiktok', codes: ['tiktokPixel'] },
  { key: 'x', icon: 'x', codes: ['xPixel', 'xLead'] },
  { key: 'linkedin', icon: 'linkedin', codes: ['linkedin', 'linkedinLead'] },
  { key: 'clarity', icon: 'eye', codes: ['clarity'] },
] as const satisfies readonly { key: string; icon: IconName; codes: readonly TrackingCode[] }[];
export type Platform = (typeof PLATFORMS)[number];

/** A code that counts one thing for an account: asked for once the account is there. */
export const UNDER: Partial<Record<TrackingCode, TrackingCode>> = {
  googleAdsLead: 'googleAds',
  googleAdsContact: 'googleAds',
  xLead: 'xPixel',
  linkedinLead: 'linkedin',
};

/** The codes that connect a platform, among those written. */
export const connectedBy = (platform: Platform, codes: Codes): TrackingCode[] =>
  platform.codes.filter((code) => !UNDER[code] && codes[code]);

/** What the site tells them, by the name Tag Manager's triggers are made on. */
export const TOLD = ['search', 'contact', 'lead'] as const;

export const CONSENT_MODES: readonly ConsentMode[] = ['ask', 'notice', 'off'];
/** What the bar says until the staff write their own. */
export const CONSENT_WORDS = {
  ask: usually((s) => s.consent.ask),
  notice: usually((s) => s.consent.notice),
};
