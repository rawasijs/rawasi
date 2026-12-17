import { createHttpClient, type HttpClient } from '@rawasi/http';
import type { Locale } from '@rawasi/shared';
import type { Session } from '@starter/api-types';
import { createApi } from './endpoints';
// rawasi:feature cms
import { createSiteApi } from './endpoints';
// rawasi:end cms
import type { SessionStore } from './session';

export interface ClientOptions {
  /** `/api/v1` on the web app's own origin, or the API's full address from the phone. */
  baseUrl: string;
  session: SessionStore;
  locale: Locale;
  /**
   * Runs refreshes one at a time where several copies of the app share one stored token (the
   * web's tabs take turns through a browser lock). One JavaScript context needs none.
   */
  inTurn?: <T>(work: () => Promise<T>) => Promise<T>;
  fetch?: typeof fetch;
}

/**
 * The API as the apps call it: requests carry the access token (with organizations, and the one
 * the session acts in), a 401 buys a new token from the stored refresh token (spent on use, so one
 * refresh at a time), and a session that cannot be renewed ends.
 */
export function createClient(o: ClientOptions) {
  const inTurn = o.inTurn ?? (<T>(work: () => Promise<T>) => work());

  /** A new access token from the stored refresh token, or null when the session is over. */
  const refresh = (): Promise<string | null> =>
    inTurn(async () => {
      const refreshToken = o.session.refreshToken();
      if (!refreshToken) return null;
      const fresh = await http.post<Session>('auth/refresh', { refreshToken }, { skipAuth: true });
      o.session.start(fresh);
      return fresh.accessToken;
    });

  const http: HttpClient = createHttpClient({
    baseUrl: o.baseUrl,
    getAccessToken: () => o.session.get().accessToken,
    refresh,
    onSessionExpired: () => o.session.end(),
    getLocale: () => o.locale,
    // rawasi:feature organizations
    // Routes that act in no organization (sign-in, my account, the platform's) ignore it.
    headers: (): Record<string, string> => {
      const id = o.session.get().organizationId;
      return id ? { 'x-organization-id': id } : {};
    },
    // rawasi:end organizations
    fetch: o.fetch,
  });

  return { http, refresh, api: createApi(http) };
}
// rawasi:feature cms

export interface SiteClientOptions {
  /** The API's address as the site's server reaches it (`http://api:3000/api/v1`). */
  baseUrl: string;
  locale: Locale;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

/** The public site's client: its routes only, no session, nothing to refresh. */
export function createSiteClient(o: SiteClientOptions) {
  const http = createHttpClient({
    baseUrl: o.baseUrl,
    getLocale: () => o.locale,
    fetch: o.fetch,
    timeoutMs: o.timeoutMs,
  });
  return createSiteApi(http);
}
// rawasi:end cms
