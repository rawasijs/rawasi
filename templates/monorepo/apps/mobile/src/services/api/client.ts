import { createClient, createSession } from '@starter/api-client';
import { LOCALE } from '@starter/shared';
import Constants from 'expo-constants';
import { organizationStore, tokenStore } from '@/services/storage/tokens';
import { apiAddress } from './address';

/**
 * The API's address: `EXPO_PUBLIC_API_URL` when set at build time (see .env.example), else in
 * development the computer running Expo (`apiAddress`).
 */
export const API_URL = apiAddress(process.env.EXPO_PUBLIC_API_URL, Constants.expoConfig?.hostUri);

/**
 * The one session: who is signed in, the organization they act in (sent with every request), the
 * access token in memory, the refresh token kept safe.
 */
export const session = createSession(tokenStore, organizationStore);

const client = createClient({ baseUrl: API_URL, session, locale: LOCALE });

/**
 * Every API call, one function per route (`@starter/api-client`, shared with the web app): the
 * service layer. Only this module creates the transport (`@rawasi/http`, which calls fetch).
 */
export const { api } = client;

/** A new access token from the stored refresh token, or null when the session is over. */
export const refreshSession = client.refresh;
