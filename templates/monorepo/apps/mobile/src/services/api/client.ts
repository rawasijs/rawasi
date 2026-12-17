import { createClient, createSession } from '@starter/api-client';
import { LOCALE } from '@starter/shared';
import Constants from 'expo-constants';
import { tokenStore } from '@/services/storage/tokens';
// rawasi:feature organizations
import { organizationStore } from '@/services/storage/tokens';
// rawasi:end organizations
import { apiAddress } from './address';

/**
 * The API's address: `EXPO_PUBLIC_API_URL` when set at build time (see .env.example), else in
 * development the computer running Expo (`apiAddress`).
 */
export const API_URL = apiAddress(process.env.EXPO_PUBLIC_API_URL, Constants.expoConfig?.hostUri);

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

const client = createClient({ baseUrl: API_URL, session, locale: LOCALE });

/**
 * Every API call, one function per route (`@starter/api-client`, shared with the web app): the
 * service layer. Only this module creates the transport (`@rawasi/http`, which calls fetch).
 */
export const { api } = client;

/** A new access token from the stored refresh token, or null when the session is over. */
export const refreshSession = client.refresh;
