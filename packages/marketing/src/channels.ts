/**
 * Where people come from. A project keeps the channel with what the visit brought (a message, a
 * booking), so its reports and its adverts speak of the same ones.
 */
export const MARKETING_CHANNELS = [
  'google_ads',
  'google',
  'meta',
  'snapchat',
  'tiktok',
  'x',
  'linkedin',
  'youtube',
  'whatsapp',
  'influencer',
  'email',
  'sms',
  'offline',
  'referral',
  'direct',
  'other',
] as const;
export type MarketingChannel = (typeof MARKETING_CHANNELS)[number];

/** What each is called: in a file, a report, a list. */
export const CHANNEL_LABELS: Readonly<Record<MarketingChannel, { ar: string; en: string }>> = {
  google_ads: { ar: 'إعلانات جوجل', en: 'Google Ads' },
  google: { ar: 'بحث جوجل', en: 'Google search' },
  meta: { ar: 'إنستغرام وفيسبوك', en: 'Instagram and Facebook' },
  snapchat: { ar: 'سناب شات', en: 'Snapchat' },
  tiktok: { ar: 'تيك توك', en: 'TikTok' },
  x: { ar: 'إكس', en: 'X' },
  linkedin: { ar: 'لينكدإن', en: 'LinkedIn' },
  youtube: { ar: 'يوتيوب', en: 'YouTube' },
  whatsapp: { ar: 'واتساب', en: 'WhatsApp' },
  influencer: { ar: 'مؤثر', en: 'Influencer' },
  email: { ar: 'البريد', en: 'Email' },
  sms: { ar: 'رسائل نصية', en: 'SMS' },
  offline: { ar: 'مطبوعات ومعارض', en: 'Print and events' },
  referral: { ar: 'موقع آخر أو توصية', en: 'Another site or a referral' },
  direct: { ar: 'زيارة مباشرة', en: 'Direct' },
  other: { ar: 'أخرى', en: 'Other' },
};

/**
 * The id each platform puts in the address when its advert is clicked, by the parameter it comes
 * in: the advertiser paid for the visit, and the platform knows it again by this.
 */
export const CLICK_PARAMETERS = {
  gclid: 'gclid',
  gbraid: 'gbraid',
  wbraid: 'wbraid',
  fbclid: 'fbclid',
  ttclid: 'ttclid',
  scClickId: 'ScCid',
  twclid: 'twclid',
  liFatId: 'li_fat_id',
} as const;
export type ClickKind = keyof typeof CLICK_PARAMETERS;
export const CLICK_KINDS = Object.keys(CLICK_PARAMETERS) as readonly ClickKind[];
export type ClickIds = { [K in ClickKind]?: string | null };

/** The words adverts use for themselves (`utm_source`), by channel. */
const SOURCES: readonly (readonly [MarketingChannel, RegExp])[] = [
  ['meta', /^(meta|facebook|fb|instagram|ig|messenger|threads|an)$/],
  ['snapchat', /^(snapchat|snap)$/],
  ['tiktok', /^tiktok$/],
  ['x', /^(x|twitter)$/],
  ['linkedin', /^linkedin$/],
  ['youtube', /^(youtube|yt)$/],
  ['whatsapp', /^(whatsapp|wa)$/],
  ['influencer', /^(influencer|influencers|creator)$/],
  ['email', /^(email|e-mail|newsletter|mail)$/],
  ['sms', /^sms$/],
  ['offline', /^(print|offline|event|expo|flyer|billboard)$/],
];

/** The sites that send people, by the end of their address. */
const HOSTS: readonly (readonly [MarketingChannel, RegExp])[] = [
  ['google', /(^|\.)google\.[a-z.]{2,6}$/],
  ['meta', /(^|\.)(facebook|instagram|threads|messenger)\.(com|net)$|^fb\.me$/],
  ['snapchat', /(^|\.)snapchat\.com$/],
  ['tiktok', /(^|\.)tiktok\.com$/],
  ['x', /(^|\.)(twitter|x)\.com$|^t\.co$/],
  ['linkedin', /(^|\.)linkedin\.com$|^lnkd\.in$/],
  ['youtube', /(^|\.)youtube\.com$|^youtu\.be$/],
  ['whatsapp', /(^|\.)whatsapp\.com$|^wa\.me$/],
];

const PAID = /(cpc|ppc|paid|ads?$|display|shopping)/;

/** What a visit says of where it came from: what `channelOf` reads. */
export interface VisitOrigin {
  /** `utm_source` and `utm_medium`. */
  source?: string | null;
  medium?: string | null;
  /** The site that linked here: its name (`www.google.com`). */
  referrer?: string | null;
  clicks?: ClickIds;
}

/**
 * The channel a visit came by. What the link says of itself comes first (it was written on
 * purpose), then the platform's click id, then the site that linked here; none of them is a visit
 * straight to the address.
 */
export function channelOf(from: VisitOrigin): MarketingChannel {
  const source = from.source?.trim().toLowerCase() ?? '';
  const medium = from.medium?.trim().toLowerCase() ?? '';
  const clicks = from.clicks ?? {};
  const googleClick = Boolean(clicks.gclid || clicks.gbraid || clicks.wbraid);
  if (/^(google|adwords|google[-_ ]?ads)$/.test(source))
    return googleClick || PAID.test(medium) || source !== 'google' ? 'google_ads' : 'google';
  const named = SOURCES.find(([, words]) => words.test(source));
  if (named) return named[0];
  if (googleClick) return 'google_ads';
  if (clicks.ttclid) return 'tiktok';
  if (clicks.scClickId) return 'snapchat';
  if (clicks.twclid) return 'x';
  if (clicks.liFatId) return 'linkedin';
  if (clicks.fbclid) return 'meta';
  if (/^(email|e-mail)$/.test(medium)) return 'email';
  if (medium === 'sms') return 'sms';
  if (source) return 'other';
  const host =
    from.referrer
      ?.trim()
      .toLowerCase()
      .replace(/^www\./, '') ?? '';
  if (!host) return medium ? 'other' : 'direct';
  return HOSTS.find(([, address]) => address.test(host))?.[0] ?? 'referral';
}
