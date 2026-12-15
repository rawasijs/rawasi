import type { Principal, RequestWithPrincipal } from './principal';

/** Verifies an access token (a JWT) and returns who it is for, or null. */
export interface AccessTokenVerifier {
  verify(token: string): Promise<Principal | null> | Principal | null;
}
export const ACCESS_TOKEN_VERIFIER = Symbol('ACCESS_TOKEN_VERIFIER');

/** Looks an API key up by its hash, checks it is active and not expired, and records its use. */
export interface ApiKeyAuthenticator {
  authenticate(rawKey: string, request: RequestWithPrincipal): Promise<Principal | null>;
}
export const API_KEY_AUTHENTICATOR = Symbol('API_KEY_AUTHENTICATOR');

/**
 * Decides whether a principal holds permissions for this request. The default reads
 * `principal.permissions`; a project with scopes (merchant, branch) reads `request.params` too.
 */
export interface AccessChecker {
  check(
    principal: Principal,
    keys: readonly string[],
    mode: 'all' | 'any',
    request: RequestWithPrincipal,
  ): Promise<boolean> | boolean;
}
export const ACCESS_CHECKER = Symbol('ACCESS_CHECKER');

/** Permission keys only a person may hold: an API key is refused on any route that needs one. */
export const PEOPLE_ONLY_PERMISSIONS = Symbol('PEOPLE_ONLY_PERMISSIONS');

/** The prefix of the project's API keys (`pk` for `pk_…`), so they may also come as `Bearer pk_…`. */
export const API_KEY_PREFIX = Symbol('API_KEY_PREFIX');

export class DefaultAccessChecker implements AccessChecker {
  check(principal: Principal, keys: readonly string[], mode: 'all' | 'any'): boolean {
    if (principal.isAdmin) return true;
    const held = new Set(principal.permissions ?? []);
    return mode === 'all' ? keys.every((k) => held.has(k)) : keys.some((k) => held.has(k));
  }
}
