import { createHttpClient, type HttpClient } from '@rawasi/http';
// rawasi:feature accounts
import { isHttpError } from '@rawasi/http';
// rawasi:end accounts
import type { Locale } from '@rawasi/shared';
// rawasi:feature accounts
import type { Session } from '@starter/api-types';
// rawasi:end accounts
import { createApi } from './endpoints';
// rawasi:feature cms
import { createSiteApi } from './endpoints';
// rawasi:end cms
// rawasi:feature accounts
import type { SessionStore } from './session';
// rawasi:end accounts

export interface ClientOptions {
  /** `/api/v1` on the web app's own origin, or the API's full address from the phone. */
  baseUrl: string;
  // rawasi:feature accounts
  session: SessionStore;
  // rawasi:end accounts
  locale: Locale;
  // rawasi:feature accounts
  /**
   * Runs refreshes one at a time where several copies of the app share one stored token (the
   * web's tabs take turns through a browser lock). One JavaScript context needs none.
   */
  inTurn?: <T>(work: () => Promise<T>) => Promise<T>;
  // rawasi:end accounts
  fetch?: typeof fetch;
}

/**
 * The API as the apps call it, in the person's language.
 * rawasi:feature accounts
 * Requests carry the access token (with organizations, and the one the session acts in), a 401
 * buys a new token from the stored refresh token (spent on use, so one refresh at a time), and a
 * session that cannot be renewed ends.
 * rawasi:end accounts
 */
export function createClient(o: ClientOptions) {
  // rawasi:feature accounts
  const inTurn = o.inTurn ?? (<T>(work: () => Promise<T>) => work());

  let refreshing: Promise<string | null> | null = null;

  /** A new access token from the stored refresh token, or null when the session is over. */
  const refresh = (): Promise<string | null> => {
    // Spent on use: whoever asks while one is on its way gets the same answer.
    refreshing ??= inTurn(async () => {
      const refreshToken = o.session.refreshToken();
      if (!refreshToken) return null;
      const fresh = await http.post<Session>('auth/refresh', { refreshToken }, { skipAuth: true });
      o.session.start(fresh);
      return fresh.accessToken;
    }).finally(() => {
      refreshing = null;
    });
    return refreshing;
  };

  /**
   * Opens the app on the session kept from the last visit: signed in, or signed out when there is
   * none or the API refuses it. Rejects when it cannot tell just now (no network, too many
   * requests, the API down): the session is kept, to try again.
   */
  const resume = async (): Promise<void> => {
    try {
      if (!(await refresh())) o.session.end();
    } catch (e) {
      if (isHttpError(e) && e.isTemporary) throw e;
      o.session.end();
    }
  };
  // rawasi:end accounts

  const http: HttpClient = createHttpClient({
    baseUrl: o.baseUrl,
    // rawasi:feature accounts
    getAccessToken: () => o.session.get().accessToken,
    refresh,
    onSessionExpired: () => o.session.end(),
    // rawasi:end accounts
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

  return {
    http,
    // rawasi:feature accounts
    refresh,
    resume,
    // rawasi:end accounts
    api: createApi(http),
  };
}
// rawasi:feature cms

export interface SiteClientOptions {
  /** The API's address as the site's server reaches it (`http://api:3000/api/v1`). */
  baseUrl: string;
  locale: Locale;
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Who the site's server calls for (`visitorHeaders` of @rawasi/server). */
  headers?: () => Record<string, string>;
}

/** The public site's client: its routes only, no session, nothing to refresh. */
export function createSiteClient(o: SiteClientOptions) {
  const http = createHttpClient({
    baseUrl: o.baseUrl,
    getLocale: () => o.locale,
    fetch: o.fetch,
    timeoutMs: o.timeoutMs,
    headers: o.headers,
  });
  return createSiteApi(http);
}
// rawasi:end cms
