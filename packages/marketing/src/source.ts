import { cutText } from '@rawasi/shared';
import { CLICK_KINDS, CLICK_PARAMETERS, type ClickKind } from './channels';
import {
  CONSENT_ANSWERS,
  mayMeasure,
  readConsent,
  type ConsentAnswer,
  type ConsentMode,
} from './consent';

/**
 * Where a visitor came from: what the advert's link says of itself, the platform's own click id,
 * the site that linked here, and the page they arrived on. Read from the address in the browser,
 * kept while it counts, and sent with what the visitor sends.
 */

const WORDS = {
  utmSource: 'utm_source',
  utmMedium: 'utm_medium',
  utmCampaign: 'utm_campaign',
  utmTerm: 'utm_term',
  utmContent: 'utm_content',
} as const;
type Word = keyof typeof WORDS;
const WORD_KEYS = Object.keys(WORDS) as readonly Word[];
/** What makes two visits the same advert's. */
const ADVERT: readonly (Word | ClickKind)[] = [...WORD_KEYS, ...CLICK_KINDS];

export type VisitSource = { [K in Word | ClickKind]?: string } & {
  /** The site that linked here: its name alone (`www.google.com`). */
  referrer?: string;
  /** The page the visit began on: its path. */
  landingPath?: string;
};

/** What the visitor's browser says beside a form: their answer, and the ids the tags keep. */
export interface BrowserSignals {
  consent?: ConsentAnswer;
  /** Meta's `_fbp` and `_fbc`, TikTok's `_ttp`, Snapchat's `_scid`. */
  fbp?: string;
  fbc?: string;
  ttp?: string;
  scCookie?: string;
  /** Google Analytics' client, from `_ga`. */
  gaClientId?: string;
}

/** What the site's server sends the API with a message or a request. */
export type SentSource = VisitSource & BrowserSignals;

/** The most characters of each: a word is cut to it, an id that is longer is no id. */
export const SOURCE_LIMITS = {
  utmSource: 120,
  utmMedium: 120,
  utmCampaign: 120,
  utmTerm: 120,
  utmContent: 120,
  gclid: 500,
  gbraid: 500,
  wbraid: 500,
  fbclid: 500,
  ttclid: 500,
  scClickId: 500,
  twclid: 500,
  liFatId: 500,
  referrer: 200,
  landingPath: 500,
  fbp: 200,
  fbc: 600,
  ttp: 200,
  scCookie: 200,
  gaClientId: 100,
} as const satisfies Record<Exclude<keyof SentSource, 'consent'>, number>;

/** The advert in an address's query, or null when it names none. */
export function sourceIn(search: string): VisitSource | null {
  const query = new URLSearchParams(search);
  const found: VisitSource = {};
  for (const key of WORD_KEYS) {
    const value = cutText(query.get(WORDS[key])?.trim() ?? '', SOURCE_LIMITS[key]);
    if (value) found[key] = value;
  }
  for (const key of CLICK_KINDS) {
    const value = query.get(CLICK_PARAMETERS[key])?.trim();
    if (value && value.length <= SOURCE_LIMITS[key]) found[key] = value;
  }
  return Object.keys(found).length > 0 ? found : null;
}

/** The site that linked here, its name alone; nothing for this one (`own`). */
export function referrerHost(referrer: string, own: string): string | undefined {
  try {
    const { hostname, protocol } = new URL(referrer);
    if (!protocol.startsWith('http') || hostname === own) return undefined;
    return hostname.slice(0, SOURCE_LIMITS.referrer) || undefined;
  } catch {
    return undefined;
  }
}

/** What a browser's own cookies are kept under. */
const SIGNAL_KEYS = ['fbp', 'fbc', 'ttp', 'scCookie', 'gaClientId'] as const;

/** Those of `keys` that are texts: one too long is cut, or left out where half of it is nothing. */
function textsIn<K extends keyof typeof SOURCE_LIMITS>(
  value: Record<string, unknown>,
  keys: readonly K[],
  long: 'cut' | 'out',
): { [P in K]?: string } {
  const found: { [P in K]?: string } = {};
  for (const key of keys) {
    const said = value[key];
    if (typeof said !== 'string' || !said) continue;
    if (said.length <= SOURCE_LIMITS[key]) found[key] = said;
    else if (long === 'cut') found[key] = cutText(said, SOURCE_LIMITS[key]);
  }
  return found;
}

/** A page of the site itself, as a browser writes it: nothing that would lead to another one. */
const OWN_PAGE = /^\/(?![/\\])\S*$/;

function visitIn(value: Record<string, unknown>): VisitSource {
  const { landingPath, ...words } = textsIn(
    value,
    [...WORD_KEYS, 'referrer', 'landingPath'],
    'cut',
  );
  return {
    ...words,
    ...(landingPath && OWN_PAGE.test(landingPath) ? { landingPath } : {}),
    ...textsIn(value, CLICK_KINDS, 'out'),
  };
}

/** What a form or the browser kept as JSON, read back: only what a source holds, as texts. */
export function readSource(json: string | null | undefined): VisitSource {
  try {
    return visitIn((JSON.parse(json ?? '') ?? {}) as Record<string, unknown>);
  } catch {
    return {};
  }
}

/**
 * What a request says of where it came from, for the API: anything wrong in it is left out, so a
 * message is never refused, nor lost, over the advert that brought it.
 */
export function sentSource(value: unknown): SentSource {
  if (value === null || typeof value !== 'object') return {};
  const sent = value as Record<string, unknown>;
  const consent = CONSENT_ANSWERS.find((answer) => answer === sent.consent);
  return {
    ...visitIn(sent),
    ...textsIn(sent, SIGNAL_KEYS, 'out'),
    ...(consent ? { consent } : {}),
  };
}

const sameAdvert = (a: VisitSource, b: VisitSource) => ADVERT.every((key) => a[key] === b[key]);
const hasOrigin = (source: VisitSource) =>
  Boolean(source.referrer) || ADVERT.some((key) => source[key]);

/** `sessionStorage` or `localStorage`, or a test's own. */
export interface SourceStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = 'source';
/** A visitor who comes back within these is still that advert's, where they agreed to be known. */
const DAYS_KEPT = 90;

/** What was kept of an earlier visit, while it still counts. */
function earlier(store: SourceStore, now: Date): VisitSource | null {
  const kept = store.getItem(KEY);
  if (!kept) return null;
  const { at } = JSON.parse(kept) as { at?: number };
  if (typeof at === 'number' && now.getTime() - at < DAYS_KEPT * 24 * 60 * 60 * 1000)
    return readSource(kept);
  store.removeItem(KEY);
  return null;
}

export interface Visit {
  /** The address on screen: `location.pathname`, `location.search`, `location.hostname`. */
  pathname: string;
  search: string;
  hostname: string;
  /** `document.referrer` and `document.cookie`. */
  referrer: string;
  cookies: string;
  /** How the site asks its visitors. */
  mode: ConsentMode;
  now: Date;
  /** `() => ({ tab: sessionStorage, browser: localStorage })`: reaching them may throw. */
  stores: () => { tab: SourceStore; browser: SourceStore };
}

/**
 * Where this visit came from. The last thing that brought them counts: an advert's link or a site
 * that linked here, kept for the tab (a form may be sent three pages later) and, for visitors who
 * may be measured, for the next visits too; one who then comes straight here is still theirs.
 */
export function rememberSource(visit: Visit): VisitSource {
  const here = sourceIn(visit.search);
  const landingPath = visit.pathname.slice(0, SOURCE_LIMITS.landingPath);
  try {
    const { tab, browser } = visit.stores();
    const known = mayMeasure(visit.mode, readConsent(visit.cookies));
    const kept = tab.getItem(KEY);
    let source = kept ? readSource(kept) : null;
    let isNew = false;
    if (!source || (here && !sameAdvert(here, source))) {
      const referrer = referrerHost(visit.referrer, visit.hostname);
      isNew = Boolean(here ?? referrer);
      source = isNew
        ? { ...here, ...(referrer ? { referrer } : {}), landingPath }
        : ((known ? earlier(browser, visit.now) : null) ?? { landingPath });
      tab.setItem(KEY, JSON.stringify(source));
    }
    if (!known) browser.removeItem(KEY);
    // A new click counts from today; one kept for the tab only, from when they agree.
    else if (isNew || (hasOrigin(source) && !browser.getItem(KEY)))
      browser.setItem(KEY, JSON.stringify({ ...source, at: visit.now.getTime() }));
    return source;
  } catch {
    // No storage: only the page the advert opened knows it.
    return { ...here, landingPath };
  }
}

/** What a visit is counted under: never a click's id, only whose click it was. */
export interface CountedSource {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrer?: string;
  click?: ClickKind;
}

/** What may be told of any visitor, agreed or not: the advert, and which platform's click it was. */
export function countedSource(source: VisitSource): CountedSource {
  const { utmSource, utmMedium, utmCampaign, referrer } = source;
  const click = CLICK_KINDS.find((key) => source[key]);
  return {
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
    ...(referrer ? { referrer } : {}),
    ...(click ? { click } : {}),
  };
}

/** One of the browser's cookies, unless it is longer than `max`. */
function cookie(cookies: string, name: string, max: number): string | undefined {
  const pair = cookies.split(/;\s*/).find((c) => c.startsWith(`${name}=`));
  if (!pair) return undefined;
  let value = pair.slice(name.length + 1);
  try {
    value = decodeURIComponent(value);
  } catch {
    // Kept as it came.
  }
  return value && value.length <= max ? value : undefined;
}

/**
 * The visitor's answer to being measured, and the ids the platforms' tags keep in cookies, from a
 * request's `Cookie` header. Whether they may be kept is `attributionOf`'s to say.
 */
export function browserSignals(cookies: string | null | undefined): BrowserSignals {
  const all = cookies ?? '';
  // `GA1.1.123456789.1700000000`: the client is the last two.
  const ga = /^GA\d\.\d+\.(\d+\.\d+)$/.exec(cookie(all, '_ga', 100) ?? '')?.[1];
  const found: { [K in keyof BrowserSignals]: BrowserSignals[K] | undefined } = {
    consent: readConsent(all) ?? undefined,
    fbp: cookie(all, '_fbp', SOURCE_LIMITS.fbp),
    fbc: cookie(all, '_fbc', SOURCE_LIMITS.fbc),
    ttp: cookie(all, '_ttp', SOURCE_LIMITS.ttp),
    scCookie: cookie(all, '_scid', SOURCE_LIMITS.scCookie),
    gaClientId: ga,
  };
  return Object.fromEntries(Object.entries(found).filter(([, v]) => v !== undefined));
}
