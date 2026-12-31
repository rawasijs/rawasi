import { isIP } from 'node:net';
import { v6Groups } from './safe-url';
import { hashToken, safeEqual } from './tokens';

/**
 * Who a request is really from when a site's own server makes its visitors' calls: to the API every
 * one of them comes from the site's address. With a key the two servers share, the site says whose
 * call it is (`visitorHeaders`), and the API believes it (`visitorOf`). Without the key, or from
 * anyone else, the headers are ignored: a visitor cannot name another address for themselves.
 */
const KEY = 'x-site-key';
const IP = 'x-visitor-ip';
const AGENT = 'x-visitor-agent';
const AGENT_MAX = 500;

export interface Visitor {
  ip: string | null;
  userAgent: string | null;
}

/** A request as Express and Nest have it. */
export interface IncomingRequest {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
}

const one = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/** Whether the request carries the shared key: it is the site's own server calling. */
export function isSiteCall(req: IncomingRequest, key: string | null | undefined): boolean {
  const given = one(req.headers[KEY]);
  // By their hashes: the key's length leaks nothing either.
  return Boolean(key && given && safeEqual(hashToken(given), hashToken(key)));
}

/**
 * The visitor's address and browser: as the site's server says them when it is the one calling, else
 * the caller's own. For a rate limit (each visitor's, not the whole site's), and for evidence.
 */
export function visitorOf(req: IncomingRequest, key: string | null | undefined): Visitor {
  const own: Visitor = {
    ip: req.ip ?? null,
    userAgent: one(req.headers['user-agent'])?.slice(0, AGENT_MAX) ?? null,
  };
  if (!isSiteCall(req, key)) return own;
  const ip = one(req.headers[IP])?.trim();
  const agent = one(req.headers[AGENT])?.trim();
  return {
    // What is not an address is not kept as evidence of anything.
    ip: ip && isIP(ip) ? ip : own.ip,
    userAgent: agent ? agent.slice(0, AGENT_MAX) : null,
  };
}

/**
 * The visitor as the site's server says them, or null when it does not: what an ad platform is told
 * must never be a server's own address in place of a visitor's.
 */
export function namedVisitor(req: IncomingRequest, key: string | null | undefined): Visitor | null {
  return isSiteCall(req, key) && one(req.headers[IP]) ? visitorOf(req, key) : null;
}

/**
 * What the site's server sends the API with a visitor's call. `request` is the visitor's own, with
 * the address the proxy in front of the site saw: the last in `X-Forwarded-For`, which a visitor
 * cannot write (`proxyHops: 2` when a CDN stands before that proxy, and so on).
 */
export function visitorHeaders(
  request: { headers: { get(name: string): string | null } },
  key: string | null | undefined,
  { proxyHops = 1 }: { proxyHops?: number } = {},
): Record<string, string> {
  if (!key) return {};
  const passed = request.headers.get('x-forwarded-for')?.split(',') ?? [];
  const ip = proxyHops > 0 ? passed.at(-proxyHops)?.trim() : undefined;
  // Headers are Latin letters: anything else would stop the call.
  const agent = request.headers.get('user-agent')?.replace(/[^\x20-\x7e]/g, '');
  return {
    [KEY]: key,
    ...(ip ? { [IP]: ip } : {}),
    ...(agent ? { [AGENT]: agent.slice(0, AGENT_MAX) } : {}),
  };
}

/**
 * What a rate limit counts an address by. An IPv4 is itself; an IPv6 is its /64, the least one
 * customer is given: counted one by one, a single line has more addresses than any limit.
 */
export function addressKey(ip: string | null | undefined): string {
  if (!ip) return '';
  if (isIP(ip) !== 6) return ip;
  const g = v6Groups(ip);
  if (!g) return ip;
  // An IPv4 written as an IPv6 (::ffff:1.2.3.4) is the same visitor.
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff)
    return [g[6]! >> 8, g[6]! & 255, g[7]! >> 8, g[7]! & 255].join('.');
  return `${g
    .slice(0, 4)
    .map((x) => x.toString(16))
    .join(':')}::/64`;
}
