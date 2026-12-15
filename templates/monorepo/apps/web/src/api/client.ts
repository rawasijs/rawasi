import { createClient, createSession } from '@starter/api-client';
import { LOCALE } from '@starter/shared';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1';

/** Where the refresh token waits between visits; the access token lives in memory only. */
const REFRESH_KEY = 'app.refresh';

export const session = createSession({
  read: () => localStorage.getItem(REFRESH_KEY),
  write: (token) =>
    token === null
      ? localStorage.removeItem(REFRESH_KEY)
      : localStorage.setItem(REFRESH_KEY, token),
});

/**
 * A refresh token is spent on use, and every tab shares the stored one: refreshes take turns
 * (a browser lock), each reading the newest token, so two tabs never spend the same one.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) return work();
  return navigator.locks.request(REFRESH_KEY, work);
}

const client = createClient({ baseUrl: BASE_URL, session, locale: LOCALE, inTurn });

/** Every API call, one function per route (`@starter/api-client`, shared with the phone app). */
export const { api } = client;

/** A new access token from the stored refresh token, or null when the session is over. */
export const refreshSession = client.refresh;
