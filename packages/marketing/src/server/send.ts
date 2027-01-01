import { assertSafeUrl, safeFetch, UrlNotAllowedError, type SafeUrlOptions } from '@rawasi/server';
import type {
  Conversion,
  ConversionProvider,
  ConversionSettings,
  HttpAnswer,
  HttpRequest,
} from './conversion';
import { ga4 } from './ga4';
import { meta } from './meta';
import { snapchat } from './snapchat';
import { tiktok } from './tiktok';
import { webhook } from './webhook';

/** Who can be told of what the site brought. */
export const CONVERSION_PROVIDERS = ['meta', 'tiktok', 'snapchat', 'ga4', 'webhook'] as const;
export type ConversionProviderName = (typeof CONVERSION_PROVIDERS)[number];

export const PROVIDERS: Readonly<Record<ConversionProviderName, ConversionProvider>> = {
  meta,
  tiktok,
  snapchat,
  ga4,
  webhook,
};

/** Trying these out needs the platform's own code, or the try would be counted as a real one. */
export const NEEDS_TEST_CODE: readonly ConversionProviderName[] = ['meta', 'tiktok'];

/**
 * Whether a platform may be told of it at all. The project's own webhook always; an ad platform
 * only where the visitor may be measured (`signals`), and Google Analytics only of a visitor it
 * knows.
 */
export function mayTell(
  provider: ConversionProviderName,
  { event, signals }: Pick<Conversion, 'event' | 'signals'>,
): boolean {
  if (!PROVIDERS[provider].events.includes(event)) return false;
  if (provider === 'webhook') return true;
  return provider === 'ga4' ? Boolean(signals?.gaClientId) : signals !== null;
}

/** How the platforms are reached: injected, so tests answer for them. */
export type ConversionHttp = (request: HttpRequest) => Promise<HttpAnswer>;

/** Never follows a redirect, nor opens a connection to a private address. */
const httpWith =
  (safe: SafeUrlOptions): ConversionHttp =>
  async ({ url, headers, body }) => {
    const signal = AbortSignal.timeout(10_000);
    const res = await safeFetch(url, { method: 'POST', headers, body, signal }, safe);
    return { status: res.status, body: (await res.text()).slice(0, 4000) };
  };
export const conversionHttp: ConversionHttp = httpWith({});

export type ConversionResult =
  | { sent: true }
  /** `again`: nobody refused it (no answer, too many at once, the platform down): try later. */
  | { sent: false; again: boolean; problem: string };

export interface SendConversionOptions extends SafeUrlOptions {
  http?: ConversionHttp;
}

/**
 * Tells one platform of one conversion, once: call it from a job, and try again only where the
 * result says so. A webhook's address is checked right before it is called, and as its connection is
 * opened (`safeFetch`).
 */
export async function sendConversion(
  provider: ConversionProviderName,
  conversion: Conversion,
  settings: ConversionSettings,
  { http, ...safe }: SendConversionOptions = {},
): Promise<ConversionResult> {
  const platform = PROVIDERS[provider];
  let answer: HttpAnswer;
  try {
    const asked = platform.request(conversion, settings);
    if (provider === 'webhook') await assertSafeUrl(asked.url, safe);
    answer = await (http ?? httpWith(safe))(asked);
  } catch (e) {
    if (e instanceof UrlNotAllowedError)
      return { sent: false, again: false, problem: `url_not_allowed: ${e.reason}` };
    const late = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return { sent: false, again: true, problem: late ? 'timeout' : 'no_answer' };
  }
  const wrong = platform.problem(answer);
  if (wrong === null) return { sent: true };
  const { status } = answer;
  return { sent: false, again: status === 408 || status === 429 || status >= 500, problem: wrong };
}
