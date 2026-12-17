/** The port the API listens on in development (its PORT). */
const API_PORT = 3000;

/**
 * Where the phone reaches the API. `EXPO_PUBLIC_API_URL` when it is set (a store build: the https
 * API). Unset, in development, the computer running Expo, at the address the phone loaded the app
 * from (`hostUri`: on a phone or an emulator that is the computer's address on the network, never
 * localhost), on the API's port; localhost when there is none (the web preview).
 */
export function apiAddress(configured: string | undefined, hostUri: string | undefined): string {
  if (configured) return configured;
  const host = /^(\[[^\]]+\]|[^:/]+)/.exec(hostUri ?? '')?.[1] ?? 'localhost';
  return `http://${host}:${API_PORT}/api/v1`;
}
