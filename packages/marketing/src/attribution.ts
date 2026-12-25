import { channelOf, CLICK_KINDS, type ClickKind, type MarketingChannel } from './channels';
import { mayMeasure, type ConsentMode } from './consent';
import type { SentSource } from './source';

/** What lets an ad platform match what follows to its click. Kept in the API, never shown. */
export type AdSignals = { [K in ClickKind]?: string } & {
  fbp?: string;
  fbc?: string;
  ttp?: string;
  scCookie?: string;
  gaClientId?: string;
  ip?: string;
  userAgent?: string;
};

/** Where a record (a message, a booking) came from, as it is kept with it. */
export interface Attribution {
  /** Null where nobody said: a record the team made by hand. */
  channel: MarketingChannel | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  referrer: string | null;
  landingPath: string | null;
  /** Null where the visitor may not be measured. */
  adSignals: AdSignals | null;
}

/** The part of it a person reads: never the platforms' ids. */
export type ShownSource = Omit<Attribution, 'adSignals'>;

const SIGNALS = [
  ...CLICK_KINDS,
  'fbp',
  'fbc',
  'ttp',
  'scCookie',
  'gaClientId',
] as const satisfies readonly (keyof AdSignals)[];

const UNSAID: Attribution = {
  channel: null,
  utmSource: null,
  utmMedium: null,
  utmCampaign: null,
  utmTerm: null,
  utmContent: null,
  referrer: null,
  landingPath: null,
  adSignals: null,
};

/**
 * What the site sent, as it is kept: the channel worked out, and the platforms' ids (with the
 * visitor's own address and browser) only where the visitor may be measured. With nothing sent, it
 * says nothing: that is not a visit straight to the address.
 */
export function attributionOf(
  source: SentSource | null | undefined,
  mode: ConsentMode,
  visitor?: { ip?: string | null; userAgent?: string | null } | null,
): Attribution {
  if (!source) return UNSAID;
  const allowed = mayMeasure(mode, source.consent);
  const signals: AdSignals = {};
  if (allowed) {
    for (const key of SIGNALS) if (source[key]) signals[key] = source[key];
    if (visitor?.ip) signals.ip = visitor.ip;
    if (visitor?.userAgent) signals.userAgent = visitor.userAgent;
  }
  return {
    channel: channelOf({
      source: source.utmSource,
      medium: source.utmMedium,
      referrer: source.referrer,
      clicks: source,
    }),
    utmSource: source.utmSource || null,
    utmMedium: source.utmMedium || null,
    utmCampaign: source.utmCampaign || null,
    utmTerm: source.utmTerm || null,
    utmContent: source.utmContent || null,
    referrer: source.referrer || null,
    landingPath: source.landingPath || null,
    adSignals: allowed ? signals : null,
  };
}

/** Whether it says nothing of where the person came from. */
const unknown = (a: Pick<Attribution, 'channel'>) => a.channel === null || a.channel === 'direct';

/**
 * A record's own source, or an earlier one's by the same person when it says none: someone who came
 * by an advert, asked, then came back days later straight to the address is still that advert's.
 */
export function inheritedAttribution(own: Attribution, earlier: Attribution | null): Attribution {
  if (!earlier) return own;
  // Nobody was there to say (a payment its gateway confirmed): the earlier one stands whole.
  if (own.channel === null) return earlier;
  if (own.channel !== 'direct' || unknown(earlier)) return own;
  return {
    ...earlier,
    // Measured only as this visit allows: a yes given then is not a yes now.
    adSignals: own.adSignals && { ...earlier.adSignals, ...own.adSignals },
  };
}

/** What a person may read of it, whatever else the record holds. */
export const shownSource = (a: ShownSource): ShownSource => ({
  channel: a.channel,
  utmSource: a.utmSource,
  utmMedium: a.utmMedium,
  utmCampaign: a.utmCampaign,
  utmTerm: a.utmTerm,
  utmContent: a.utmContent,
  referrer: a.referrer,
  landingPath: a.landingPath,
});
