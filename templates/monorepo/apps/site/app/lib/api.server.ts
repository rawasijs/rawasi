import { visitorHeaders } from '@rawasi/server';
import type { Locale } from '@rawasi/shared';
import { createSiteClient, type SiteApi } from '@starter/api-client';
import { env } from './env.server';

export type { SiteApi };

/**
 * The API's public site routes, asked in a language: every call this server makes. With the
 * visitor's own `request` (what they send: a form, a visit), the API counts it against them alone.
 */
export function siteApi(locale: Locale, request?: Request): SiteApi {
  return createSiteClient({
    baseUrl: env.API_URL,
    locale,
    timeoutMs: 10_000,
    headers: () =>
      request ? visitorHeaders(request, env.SITE_API_KEY, { proxyHops: env.TRUST_PROXY_HOPS }) : {},
  });
}
