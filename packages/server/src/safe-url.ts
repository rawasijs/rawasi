import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

/** Thrown when the server refuses to call an address. Map it to `URL_NOT_ALLOWED`. */
export class UrlNotAllowedError extends Error {
  constructor(
    readonly url: string,
    readonly reason: string,
  ) {
    super(`URL not allowed (${reason})`);
    this.name = 'UrlNotAllowedError';
  }
}

const V4_BLOCKED: readonly [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // link-local, cloud metadata
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved and broadcast
];

function v4ToInt(ip: string): number {
  return ip.split('.').reduce((n, part) => (n << 8) + Number(part), 0) >>> 0;
}

function inV4Range(ip: string, base: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (v4ToInt(ip) & mask) === (v4ToInt(base) & mask);
}

/** Expands an IPv6 address to 8 groups of numbers. */
export function v6Groups(ip: string): number[] | null {
  let text = ip.toLowerCase().split('%')[0] ?? '';
  const v4Tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (v4Tail?.[1]) {
    const n = v4ToInt(v4Tail[1]);
    text =
      text.slice(0, -v4Tail[1].length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const [head, tail] = text.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined ? (tail ? tail.split(':') : []) : [];
  const missing = 8 - h.length - t.length;
  if (tail === undefined && h.length !== 8) return null;
  const groups = [...h, ...Array<string>(tail !== undefined ? missing : 0).fill('0'), ...t];
  return groups.length === 8 ? groups.map((g) => parseInt(g || '0', 16)) : null;
}

/**
 * True for any address the server must not call on someone else's behalf: loopback, private,
 * link-local (cloud metadata), carrier-grade NAT, multicast, reserved, documentation ranges,
 * IPv6 unique-local and site-local, and IPv4 hidden inside IPv6 (mapped, NAT64, 6to4, Teredo).
 */
export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip.split('%')[0] ?? '');
  if (kind === 4) return V4_BLOCKED.some(([base, bits]) => inV4Range(ip, base, bits));
  if (kind !== 6) return true;
  const g = v6Groups(ip);
  if (!g) return true;
  const [a, b] = g as [number, number, ...number[]];
  const allZeroTo = (n: number) => g.slice(0, n).every((x) => x === 0);
  if (allZeroTo(7) && (g[7] === 0 || g[7] === 1)) return true; // :: and ::1
  const embeddedV4 = () => `${g[6]! >> 8}.${g[6]! & 255}.${g[7]! >> 8}.${g[7]! & 255}`;
  if (allZeroTo(5) && g[5] === 0xffff) return isPrivateAddress(embeddedV4()); // ::ffff:a.b.c.d
  if (allZeroTo(6)) return true; // IPv4-compatible, deprecated
  if (a === 0x64 && b === 0xff9b) return isPrivateAddress(embeddedV4()); // NAT64
  if (a === 0x2002) return true; // 6to4: any IPv4 inside, relays long gone
  if (a === 0x2001 && b === 0) return true; // Teredo, the same
  if ((a & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((a & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((a & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local, deprecated
  if ((a & 0xff00) === 0xff00) return true; // multicast
  if (a === 0x2001 && b === 0x0db8) return true; // documentation
  return false;
}

export interface SafeUrlOptions {
  /** Allow http:// as well as https:// (default false; true only in development). */
  allowHttp?: boolean;
  /** Allow private addresses (default false; true only in development and tests). */
  allowPrivate?: boolean;
  /** Ports allowed (default: any). */
  allowedPorts?: readonly number[];
  /** DNS resolver, replaceable in tests. */
  resolve?: (host: string) => Promise<string[]>;
}

const defaultResolve = async (host: string): Promise<string[]> =>
  (await lookup(host, { all: true, verbatim: true })).map((r) => r.address);

/**
 * Checks an outgoing address (a webhook, an AI provider, an image to fetch) and returns it
 * parsed, or throws `UrlNotAllowedError`. Every address the host resolves to must be public.
 * Check again right before each request: DNS can change between saving and sending.
 * Pair it with `redirect: 'manual'` so a redirect cannot lead somewhere private.
 */
export async function assertSafeUrl(raw: string, options: SafeUrlOptions = {}): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UrlNotAllowedError(raw, 'invalid');
  }
  const okProtocol = url.protocol === 'https:' || (options.allowHttp && url.protocol === 'http:');
  if (!okProtocol) throw new UrlNotAllowedError(raw, 'protocol');
  if (url.username || url.password) throw new UrlNotAllowedError(raw, 'credentials');
  if (options.allowedPorts && url.port) {
    if (!options.allowedPorts.includes(Number(url.port))) throw new UrlNotAllowedError(raw, 'port');
  }
  if (options.allowPrivate) return url;

  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) {
    throw new UrlNotAllowedError(raw, 'private');
  }
  let addresses: string[];
  if (isIP(host)) addresses = [host];
  else {
    try {
      addresses = await (options.resolve ?? defaultResolve)(host);
    } catch {
      throw new UrlNotAllowedError(raw, 'dns');
    }
  }
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new UrlNotAllowedError(raw, 'private');
  }
  return url;
}
