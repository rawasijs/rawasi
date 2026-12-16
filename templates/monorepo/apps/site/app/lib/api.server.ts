import type { Locale } from '@rawasi/shared';
import { createSiteClient, type SiteApi } from '@starter/api-client';
import { env } from './env.server';

export type { SiteApi };

/** The API's public site routes, asked in a language: every call this server makes. */
export function siteApi(locale: Locale): SiteApi {
  return createSiteClient({ baseUrl: env.API_URL, locale, timeoutMs: 10_000 });
}
