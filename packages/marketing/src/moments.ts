import type { TagCode, TagCodes } from './tags';

/** What a visitor does that an advert is judged by. A payment is told by the server alone. */
export const MOMENTS = [
  /** Something was opened: a product, a service. */
  'view',
  'search',
  /** They reached out: WhatsApp, a call. */
  'contact',
  /** A longer request was begun: a booking, an application, a checkout. */
  'start',
  /** They left their details: a form. */
  'lead',
  /** A whole request was handed in: a booking, an application, a registration. */
  'application',
] as const;
export type Moment = (typeof MOMENTS)[number];

export interface MomentDetails {
  /** What it is about (a product's code), or the request's own number. */
  id?: string;
  name?: string;
  kind?: string;
  term?: string;
  /** How they reached out. */
  method?: 'whatsapp' | 'phone' | 'form';
}

/**
 * Each moment in each platform's own words. The server's conversions (`@rawasi/marketing/server`)
 * say `lead` and `application` by the same names with the same number, so each is counted once.
 */
const NAMES: Readonly<
  Record<
    Moment,
    { ga4?: string; meta: string; tiktok: string; snap: string; x?: TagCode; linkedin?: TagCode }
  >
> = {
  view: { ga4: 'view_item', meta: 'ViewContent', tiktok: 'ViewContent', snap: 'VIEW_CONTENT' },
  // Analytics counts the site's search by itself, off the address.
  search: { meta: 'Search', tiktok: 'Search', snap: 'SEARCH' },
  contact: { ga4: 'contact', meta: 'Contact', tiktok: 'Contact', snap: 'CUSTOM_EVENT_1' },
  start: {
    ga4: 'request_start',
    meta: 'InitiateCheckout',
    tiktok: 'InitiateCheckout',
    snap: 'START_CHECKOUT',
  },
  lead: {
    ga4: 'generate_lead',
    meta: 'Lead',
    tiktok: 'Lead',
    snap: 'SIGN_UP',
    x: 'xLead',
    linkedin: 'linkedinLead',
  },
  application: {
    ga4: 'submit_application',
    meta: 'SubmitApplication',
    tiktok: 'SubmitApplication',
    snap: 'CUSTOM_EVENT_2',
    x: 'xApplication',
    linkedin: 'linkedinApplication',
  },
};

type Tell = (...args: unknown[]) => void;

/** What the connected platforms left on the page, where they run: `window`. */
export interface TagsPage {
  dataLayer?: unknown[];
  gtag?: Tell;
  fbq?: Tell;
  ttq?: { track?: Tell };
  snaptr?: Tell;
  twq?: Tell;
  lintrk?: Tell;
  clarity?: Tell;
}

/** The label Google Ads counts a moment under: the owner's, one for each kind of conversion. */
function adsLabel(codes: TagCodes, moment: Moment): string | null | undefined {
  if (moment === 'lead') return codes.googleAdsLead;
  if (moment === 'application') return codes.googleAdsApplication ?? codes.googleAdsLead;
  return moment === 'contact' ? codes.googleAdsContact : null;
}

/**
 * The key to remember a moment by where it is told once however often its page is opened (what was
 * asked for has a number), or null where it is told each time.
 */
export const momentKey = (moment: Moment, { id }: MomentDetails = {}): string | null =>
  moment === 'lead' || moment === 'application'
    ? `told:${moment}:${id ?? ''}`
    : moment === 'start'
      ? 'told:start'
      : null;

/** Without the empty ones: a platform shows what it is sent. */
const said = (values: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));

/**
 * Tells every platform that runs on the page (`window`) of a moment, each in its own words. `lead`
 * and `application` carry the request's number, the one the server tells them with.
 */
export function tellTags(
  page: TagsPage,
  codes: TagCodes,
  moment: Moment,
  details: MomentDetails = {},
): void {
  const { dataLayer, gtag, fbq, ttq, snaptr, twq, lintrk, clarity } = page;
  const { id, name, kind, term, method } = details;
  const names = NAMES[moment];
  const number = moment === 'lead' || moment === 'application' ? id : undefined;
  const item = moment === 'view';

  // Tag Manager's triggers are made on these names.
  if (codes.gtm) dataLayer?.push({ event: moment, ...said({ ...details }) });
  if (names.ga4 && (codes.ga4 ?? codes.googleAds))
    gtag?.(
      'event',
      names.ga4,
      item
        ? { items: [said({ item_id: id, item_name: name, item_category: kind })] }
        : said({ method, reference: number }),
    );
  const label = adsLabel(codes, moment);
  if (codes.googleAds && label)
    gtag?.('event', 'conversion', {
      send_to: `${codes.googleAds}/${label}`,
      ...(number ? { transaction_id: number } : {}),
      transport_type: 'beacon',
    });
  fbq?.(
    'track',
    names.meta,
    said({
      ...(item ? { content_ids: id && [id], content_name: name, content_category: kind } : {}),
      search_string: term,
    }),
    ...(number ? [{ eventID: number }] : []),
  );
  ttq?.track?.(
    names.tiktok,
    said({
      ...(item
        ? {
            content_type: 'product',
            contents: [said({ content_id: id, content_name: name, content_category: kind })],
          }
        : {}),
      query: term,
    }),
    ...(number ? [{ event_id: number }] : []),
  );
  snaptr?.(
    'track',
    names.snap,
    said({
      ...(item ? { item_ids: id && [id], item_category: kind, description: name } : {}),
      search_string: term,
      client_dedup_id: number,
    }),
  );
  const x = names.x && codes[names.x];
  if (x) twq?.('event', x, said({ conversion_id: number }));
  const linkedin = names.linkedin && codes[names.linkedin];
  if (linkedin) lintrk?.('track', { conversion_id: Number(linkedin) });
  clarity?.('event', moment);
}

/** Snapchat alone does not see by itself a page opened inside the site without a full load. */
export const tellPage = (page: TagsPage): void => page.snaptr?.('track', 'PAGE_VIEW');
