/**
 * Programs installed on a computer that are gone back to by a scheme of their own. A scheme with a
 * dot in it (`com.acme.app:/…`, RFC 8252, 7.1) needs no place here; any other is refused, since a
 * browser hands some to programs that would run what the address says.
 */
const APP_SCHEMES = new Set([
  'claude:',
  'cursor:',
  'vscode:',
  'vscode-insiders:',
  'vscodium:',
  'windsurf:',
  'zed:',
  'raycast:',
]);
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
export const REDIRECT_MAX = 1000;

const parsed = (raw: string): URL | null => {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
};
const isLoopback = (u: URL) => u.protocol === 'http:' && LOOPBACK.has(u.hostname);

/**
 * Whether an app may ask for people to be sent back there: https, this computer (http on the
 * loopback), or an installed program's own scheme (`cursor://…`). Never with a fragment or a
 * password in it.
 */
export function isRedirectUri(raw: string): boolean {
  const u = parsed(raw);
  if (!u || raw.length > REDIRECT_MAX || raw.includes('#') || u.username || u.password)
    return false;
  if (u.protocol === 'https:') return true;
  if (u.protocol === 'http:') return isLoopback(u);
  const own = APP_SCHEMES.has(u.protocol) || /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+:$/.test(u.protocol);
  return own && raw.slice(u.protocol.length).startsWith('/');
}

/**
 * Whether the address asked for is one the app registered: the same, letter for letter. A program
 * on this computer listens on whichever port is free, so its port may differ (RFC 8252, 7.3).
 */
export function matchesRedirect(asked: string, registered: readonly string[]): boolean {
  if (registered.includes(asked)) return true;
  const a = parsed(asked);
  if (!a || !isLoopback(a) || !isRedirectUri(asked)) return false;
  return registered.some((r) => {
    const b = parsed(r);
    return (
      b !== null &&
      isLoopback(b) &&
      a.hostname === b.hostname &&
      a.pathname === b.pathname &&
      a.search === b.search
    );
  });
}

/** Where a person is sent back to, as they would know it: a site's domain, or the program's. */
export function returnsTo(uri: string): string {
  const u = new URL(uri);
  if (u.protocol === 'https:') return u.host;
  return isLoopback(u) ? u.hostname : u.protocol.slice(0, -1);
}

/** The address with more in its query. */
export function withQuery(uri: string, more: Record<string, string | undefined>): string {
  const u = new URL(uri);
  for (const [k, v] of Object.entries(more)) if (v !== undefined) u.searchParams.set(k, v);
  return u.toString();
}
