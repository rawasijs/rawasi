import { visitorHeaders } from '@rawasi/server';
import type { Locale } from '@rawasi/shared';
import { createSiteClient, type SiteApi } from '@starter/api-client';
import { env } from './env.server';

export type { SiteApi };

/**
 * The API's public site routes, asked in a language: every call this server makes. With the
 * visitor's own `request` (what they send: a form, a visit), the API counts it against them alone.
 * `timeoutMs`: longer, for what takes longer than reading a table.
 */
export function siteApi(locale: Locale, request?: Request, timeoutMs = 10_000): SiteApi {
  return createSiteClient({
    baseUrl: env.API_URL,
    locale,
    timeoutMs,
    headers: () =>
      request ? visitorHeaders(request, env.SITE_API_KEY, { proxyHops: env.TRUST_PROXY_HOPS }) : {},
  });
}
