import type { Env } from '../../config/env';
import { CONSENT_PATH, MCP_PATH, OAUTH_SCOPE } from './connections.constants';

const API = '/api/v1';
const clean = (url: string) => url.replace(/\/+$/, '');

/** The public addresses programs connect to: the API as people's browsers reach it. */
export function addresses(env: Env) {
  const origin = new URL(env.API_URL ?? env.APP_URL).origin;
  return {
    /** Who gives the tokens (OAuth's issuer). */
    issuer: origin,
    api: `${origin}${API}`,
    mcp: `${origin}${API}/${MCP_PATH}`,
    consent: `${clean(env.APP_URL)}/${CONSENT_PATH}`,
    /** Where a program refused for want of a token reads how to get one (RFC 9728). */
    resourceMetadata: `${origin}/.well-known/oauth-protected-resource${API}/${MCP_PATH}`,
    oauth: `${origin}${API}/oauth`,
  };
}

/** What programs call this server in their settings: `app.acme.sa` → `app-acme-sa`. */
export function serverName(env: Env): string {
  const { hostname } = new URL(addresses(env).issuer);
  const name = hostname
    .replace(/^www\./, '')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '');
  return name === 'localhost' || name === '' ? 'app' : name;
}

/** What a program reads to find its way in: this server, and who gives tokens for it. */
export function wellKnown(env: Env): Record<string, Record<string, unknown>> {
  const a = addresses(env);
  const resource = {
    resource: a.mcp,
    authorization_servers: [a.issuer],
    scopes_supported: [OAUTH_SCOPE],
    bearer_methods_supported: ['header'],
  };
  return {
    '/.well-known/oauth-protected-resource': resource,
    [`/.well-known/oauth-protected-resource${API}/${MCP_PATH}`]: resource,
    '/.well-known/oauth-authorization-server': {
      issuer: a.issuer,
      authorization_endpoint: a.consent,
      token_endpoint: `${a.oauth}/token`,
      registration_endpoint: `${a.oauth}/register`,
      revocation_endpoint: `${a.oauth}/revoke`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
      revocation_endpoint_auth_methods_supported: ['none'],
      authorization_response_iss_parameter_supported: true,
      scopes_supported: [OAUTH_SCOPE],
    },
  };
}
