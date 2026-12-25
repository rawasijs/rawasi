import { CONSENT_COOKIE, type ConsentMode } from './consent';

/**
 * The codes a site's owner connects: each platform's own id, and the labels under which some count
 * a moment (`moments.ts`). Its shape is checked where it is saved, since it is written into the
 * site's pages: letters, digits and dashes, so it can be nothing but a code there.
 */
export const TAG_CODES = {
  ga4: { shape: /^G-[A-Z0-9]{4,20}$/, example: 'G-AB12CD34EF' },
  gtm: { shape: /^GTM-[A-Z0-9]{4,12}$/, example: 'GTM-AB12CD3' },
  googleAds: { shape: /^AW-\d{6,16}$/, example: 'AW-12345678901' },
  googleAdsLead: { shape: /^[\w-]{8,40}$/, example: 'aBcDeFgHiJkLmNoPqR' },
  googleAdsContact: { shape: /^[\w-]{8,40}$/, example: 'aBcDeFgHiJkLmNoPqR' },
  googleAdsApplication: { shape: /^[\w-]{8,40}$/, example: 'aBcDeFgHiJkLmNoPqR' },
  metaPixel: { shape: /^\d{8,20}$/, example: '123456789012345' },
  tiktokPixel: { shape: /^[A-Z0-9]{12,30}$/, example: 'C4ABCDEF1234567890' },
  snapPixel: { shape: /^[0-9a-f-]{36}$/i, example: '00000000-0000-0000-0000-000000000000' },
  xPixel: { shape: /^[a-z0-9]{4,12}$/i, example: 'o1abc' },
  xLead: { shape: /^tw-[a-z0-9]{4,12}-[a-z0-9]{4,12}$/i, example: 'tw-o1abc-o1def' },
  xApplication: { shape: /^tw-[a-z0-9]{4,12}-[a-z0-9]{4,12}$/i, example: 'tw-o1abc-o1def' },
  linkedin: { shape: /^\d{4,12}$/, example: '1234567' },
  linkedinLead: { shape: /^\d{4,12}$/, example: '12345678' },
  linkedinApplication: { shape: /^\d{4,12}$/, example: '12345678' },
  clarity: { shape: /^[a-z0-9]{8,14}$/i, example: 'abcdefghij' },
} as const satisfies Record<string, { shape: RegExp; example: string }>;
export type TagCode = keyof typeof TAG_CODES;
export type TagCodes = { readonly [K in TagCode]?: string | null };

const ADS_LABEL = /AW-\d+\/([\w-]{8,40})/;
const X_EVENT = /\b(tw-[a-z0-9]{4,12}-[a-z0-9]{4,12})\b/i;
const LINKEDIN_CONVERSION = /conversion_id['"]?\s*:\s*['"]?(\d{4,12})/;
/** Where each code stands in the snippet its platform gives to paste. */
const IN_SNIPPET: Readonly<Record<TagCode, RegExp>> = {
  ga4: /\b(G-[A-Z0-9]{4,20})\b/,
  gtm: /\b(GTM-[A-Z0-9]{4,12})\b/,
  googleAds: /\b(AW-\d{6,16})\b/,
  googleAdsLead: ADS_LABEL,
  googleAdsContact: ADS_LABEL,
  googleAdsApplication: ADS_LABEL,
  metaPixel: /['"]init['"]\s*,\s*['"](\d{8,20})/,
  tiktokPixel: /\.load\(\s*['"]([A-Z0-9]{12,30})/,
  snapPixel: /['"]init['"]\s*,\s*['"]([0-9a-f-]{36})/i,
  xPixel: /['"]config['"]\s*,\s*['"]([a-z0-9]{4,12})/i,
  xLead: X_EVENT,
  xApplication: X_EVENT,
  linkedin: /_linkedin_partner_id\s*=\s*['"]?(\d{4,12})/,
  linkedinLead: LINKEDIN_CONVERSION,
  linkedinApplication: LINKEDIN_CONVERSION,
  clarity: /['"]script['"]\s*,\s*['"]([a-z0-9]{8,14})['"]/i,
};

/**
 * The code in what was pasted: a platform gives its whole snippet, not the code alone. Anything else
 * comes back trimmed, for its shape to be checked.
 */
export const tagCodeIn = (key: TagCode, pasted: string): string =>
  IN_SNIPPET[key].exec(pasted)?.[1] ?? pasted.trim();

/** The codes that start a tag of their own; the rest are labels inside one of these. */
const PLATFORMS = [
  'ga4',
  'gtm',
  'googleAds',
  'metaPixel',
  'tiktokPixel',
  'snapPixel',
  'xPixel',
  'linkedin',
  'clarity',
] as const satisfies readonly TagCode[];

/** Whether the site measures at all: without a tag there is nothing to ask a visitor about. */
export const hasTags = (codes: TagCodes): boolean => PLATFORMS.some((key) => Boolean(codes[key]));

const GOOGLE = 'https://www.googletagmanager.com';
const GRANTED =
  "{ad_storage:'granted',analytics_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'}";

/** Each platform's own snippet, by its id: the calls made before its file arrives wait in a queue. */
const SNIPPETS: { readonly [K in TagCode]?: (id: string) => string } = {
  metaPixel: (id) =>
    `!function(f){if(f.fbq)return;var n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[]}(w);w.fbq('init','${id}');w.fbq('track','PageView');load('https://connect.facebook.net/en_US/fbevents.js');`,
  tiktokPixel: (id) =>
    `!function(t){w.TiktokAnalyticsObject=t;var q=w[t]=w[t]||[],u='https://analytics.tiktok.com/i18n/pixel/events.js';q.methods=['page','track','identify','instances','debug','on','off','once','ready','alias','group','enableCookie','disableCookie','holdConsent','revokeConsent','grantConsent'];q.setAndDefer=function(o,m){o[m]=function(){o.push([m].concat([].slice.call(arguments)))}};q.methods.forEach(function(m){q.setAndDefer(q,m)});q.instance=function(i){var e=q._i[i]||[];q.methods.forEach(function(m){q.setAndDefer(e,m)});return e};q._i={'${id}':[]};q._i['${id}']._u=u;q._t={'${id}':+new Date};q._o={'${id}':{}};q.page();load(u+'?sdkid=${id}&lib='+t)}('ttq');`,
  snapPixel: (id) =>
    `!function(){if(w.snaptr)return;var a=w.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[]}();w.snaptr('init','${id}');w.snaptr('track','PAGE_VIEW');load('https://sc-static.net/scevent.min.js');`,
  xPixel: (id) =>
    `!function(){if(w.twq)return;var s=w.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments)};s.version='1.1';s.queue=[]}();w.twq('config','${id}');load('https://static.ads-twitter.com/uwt.js');`,
  linkedin: (id) =>
    `w._linkedin_partner_id='${id}';(w._linkedin_data_partner_ids=w._linkedin_data_partner_ids||[]).push('${id}');if(!w.lintrk){w.lintrk=function(a,b){w.lintrk.q.push([a,b])};w.lintrk.q=[]}load('https://snap.licdn.com/li.lms-analytics/insight.min.js');`,
  clarity: (id) =>
    `w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments)};if(agreed)w.clarity('consentv2',{ad_Storage:'granted',analytics_Storage:'granted'});load('https://www.clarity.ms/tag/${id}');`,
};

/** Google's: one tag for Analytics and Ads, and Tag Manager beside it, told of the agreement first. */
function google({ ga4, gtm, googleAds }: TagCodes): string {
  const own = [ga4, googleAds].filter((id): id is string => Boolean(id));
  if (own.length === 0 && !gtm) return '';
  return [
    'w.dataLayer=w.dataLayer||[];w.gtag=function(){w.dataLayer.push(arguments)};',
    `if(agreed)w.gtag('consent','default',${GRANTED});`,
    own[0] &&
      `w.gtag('js',new Date());${own.map((id) => `w.gtag('config','${id}');`).join('')}load('${GOOGLE}/gtag/js?id=${own[0]}');`,
    gtm &&
      `w.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});load('${GOOGLE}/gtm.js?id=${gtm}');`,
  ]
    .filter(Boolean)
    .join('');
}

/** What the script leaves on the page: how it is started on a yes, and whether it runs. */
export interface TagsStarter {
  startTags?: (agreed: boolean) => void;
  tagsOn?: boolean;
}

/**
 * The inline script that starts what the owner connected: at once where the visitor may be measured,
 * else when they agree (`window.startTags(true)`, called by the consent bar). It is the browser that
 * decides, by its cookie, so a page kept by a CDN is the same for everyone. A code that is not of
 * its shape is left out. '' when nothing is connected.
 */
export function tagsScript(codes: TagCodes, mode: ConsentMode): string {
  const sound: TagCodes = Object.fromEntries(
    Object.entries(codes).filter(
      ([key, code]) => typeof code === 'string' && TAG_CODES[key as TagCode]?.shape.test(code),
    ),
  );
  const lines = [
    google(sound),
    ...Object.entries(SNIPPETS).map(([key, snippet]) => {
      const id = sound[key as TagCode];
      return id ? snippet(id) : '';
    }),
  ].filter(Boolean);
  if (lines.length === 0) return '';
  const start = mode === 'off' ? 'true' : mode === 'notice' ? "a!=='denied'" : "a==='granted'";
  return `!function(w,d){
function load(u){var s=d.createElement('script');s.async=!0;s.src=u;d.head.appendChild(s)}
w.startTags=function(agreed){if(w.tagsOn)return;w.tagsOn=!0;
${lines.join('\n')}
};
var a=(/(?:^|;\\s*)${CONSENT_COOKIE}=(granted|denied)(?:;|$)/.exec(d.cookie)||[])[1];
if(${start})w.startTags(a==='granted');
}(window,document);`;
}
