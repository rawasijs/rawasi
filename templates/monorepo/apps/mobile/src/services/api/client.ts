import { createClient } from '@starter/api-client';
// rawasi:feature accounts
import { createSession } from '@starter/api-client';
// rawasi:end accounts
import { LOCALE } from '@starter/shared';
import Constants from 'expo-constants';
// rawasi:feature accounts
import { tokenStore } from '@/services/storage/tokens';
// rawasi:feature organizations
import { organizationStore } from '@/services/storage/tokens';
// rawasi:end organizations
// rawasi:end accounts
import { apiAddress } from './address';

/**
 * The API's address: `EXPO_PUBLIC_API_URL` when set at build time (see .env.example), else in
 * development the computer running Expo (`apiAddress`).
 */
export const API_URL = apiAddress(process.env.EXPO_PUBLIC_API_URL, Constants.expoConfig?.hostUri);

// rawasi:feature accounts
/**
 * The one session: who is signed in (with organizations, the one they act in, sent with every
 * request), the access token in memory, the refresh token kept safe.
 */
export const session = createSession(
  tokenStore,
  // rawasi:feature organizations
  organizationStore,
  // rawasi:end organizations
);
// rawasi:end accounts

const client = createClient({
  baseUrl: API_URL,
  // rawasi:feature accounts
  session,
  // rawasi:end accounts
  locale: LOCALE,
});

/**
 * Every API call, one function per route (`@starter/api-client`, shared with the web app): the
 * service layer. Only this module creates the transport (`@rawasi/http`, which calls fetch).
 */
export const { api } = client;
// rawasi:feature accounts

/** Opens the app on the last visit's session; rejects when it cannot tell just now (try again). */
export const resumeSession = client.resume;
// rawasi:end accounts
