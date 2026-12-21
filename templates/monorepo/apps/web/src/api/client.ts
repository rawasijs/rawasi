import { createClient } from '@starter/api-client';
// rawasi:feature accounts
import { createSession } from '@starter/api-client';
// rawasi:end accounts
import { LOCALE } from '@starter/shared';

/** The API's address: VITE_API_URL, or `/api/v1` on this page's own origin. */
export const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1';
const BASE_URL = API_BASE_URL;
// rawasi:feature accounts

/** Where the refresh token waits between visits; the access token lives in memory only. */
const REFRESH_KEY = 'app.refresh';
// rawasi:feature organizations
/** The organization chosen last, to act in it again on the next visit. */
const ORGANIZATION_KEY = 'app.organization';
// rawasi:end organizations

const stored = (key: string) => ({
  read: () => localStorage.getItem(key),
  write: (value: string | null) =>
    value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value),
});

export const session = createSession(
  stored(REFRESH_KEY),
  // rawasi:feature organizations
  stored(ORGANIZATION_KEY),
  // rawasi:end organizations
);

/**
 * A refresh token is spent on use, and every tab shares the stored one: refreshes take turns
 * (a browser lock), each reading the newest token, so two tabs never spend the same one.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) return work();
  return navigator.locks.request(REFRESH_KEY, work);
}
// rawasi:end accounts

const client = createClient({
  baseUrl: BASE_URL,
  // rawasi:feature accounts
  session,
  inTurn,
  // rawasi:end accounts
  locale: LOCALE,
});

/** Every API call, one function per route (`@starter/api-client`, shared with the phone app). */
export const { api } = client;
// rawasi:feature accounts

/** Opens the app on the last visit's session; rejects when it cannot tell just now (try again). */
export const resumeSession = client.resume;
// rawasi:end accounts
