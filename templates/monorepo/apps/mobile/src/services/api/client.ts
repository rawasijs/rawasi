import { createClient, createSession } from '@starter/api-client';
import { LOCALE } from '@starter/shared';
import { organizationStore, tokenStore } from '@/services/storage/tokens';

/** The API's address, set at build time (`EXPO_PUBLIC_API_URL`, see .env.example). */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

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
