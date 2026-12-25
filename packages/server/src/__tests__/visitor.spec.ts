import { describe, expect, it } from 'vitest';
import { isSiteCall, namedVisitor, visitorHeaders, visitorOf } from '../visitor';

const KEY = 'k'.repeat(40);
/** The API's view of a call the site's server made. */
const fromSite = (headers: Record<string, string>) => ({
  ip: '10.0.0.5',
  headers: { 'user-agent': 'node', 'x-site-key': KEY, ...headers },
});
/** The site's view of what a visitor sent it. */
const visitor = (headers: Record<string, string>) => ({ headers: new Headers(headers) });

describe('who a call from a site’s server is for', () => {
  it('is the visitor the site names', () => {
    const headers = visitorHeaders(
      // What a visitor wrote first is not believed: the proxy's own word is the last.
      visitor({ 'x-forwarded-for': '10.9.9.9, 203.0.113.7', 'user-agent': 'Safari/17' }),
      KEY,
    );
    const named = { ip: '203.0.113.7', userAgent: 'Safari/17' };
    expect(visitorOf(fromSite(headers), KEY)).toEqual(named);
    expect(namedVisitor(fromSite(headers), KEY)).toEqual(named);
    expect(visitorOf(fromSite({ 'x-visitor-ip': '2001:db8::1' }), KEY).ip).toBe('2001:db8::1');
  });

  it('is the caller itself without the key, with a wrong one, or when none is set', () => {
    const own = { ip: '198.51.100.9', userAgent: 'curl/8' };
    const direct = (headers: Record<string, string> = {}) => ({
      ip: own.ip,
      headers: {
        'user-agent': own.userAgent,
        'x-visitor-ip': '203.0.113.7',
        'x-visitor-agent': 'Safari/17',
        ...headers,
      },
    });
    expect(visitorOf(direct(), KEY)).toEqual(own);
    expect(visitorOf(direct({ 'x-site-key': 'wrong' }), KEY)).toEqual(own);
    for (const unset of [undefined, null, ''])
      expect(visitorOf(direct({ 'x-site-key': KEY }), unset)).toEqual(own);
    expect(namedVisitor(direct({ 'x-site-key': 'wrong' }), KEY)).toBeNull();
    expect(isSiteCall(direct(), KEY)).toBe(false);
    expect(isSiteCall(direct({ 'x-site-key': KEY }), KEY)).toBe(true);
  });

  it('keeps no address that is not one, and never the server’s own as a visitor’s', () => {
    expect(visitorOf(fromSite({ 'x-visitor-ip': '<script>' }), KEY).ip).toBe('10.0.0.5');
    expect(visitorOf(fromSite({}), KEY)).toEqual({ ip: '10.0.0.5', userAgent: null });
    expect(namedVisitor(fromSite({}), KEY)).toBeNull();
  });

  it('counts the proxies in front: a CDN’s own address is not the visitor’s', () => {
    const behindCdn = visitor({ 'x-forwarded-for': '203.0.113.7, 198.18.0.1' });
    expect(visitorHeaders(behindCdn, KEY, { proxyHops: 2 })['x-visitor-ip']).toBe('203.0.113.7');
    // Nothing in front that can be believed.
    expect(visitorHeaders(behindCdn, KEY, { proxyHops: 0 })).not.toHaveProperty('x-visitor-ip');
    expect(visitorHeaders(behindCdn, KEY, { proxyHops: 5 })).not.toHaveProperty('x-visitor-ip');
  });

  it('says nothing without a key, and the key alone when nothing says who it is', () => {
    expect(visitorHeaders(visitor({ 'x-forwarded-for': '203.0.113.7' }), null)).toEqual({});
    expect(visitorHeaders(visitor({}), KEY)).toEqual({ 'x-site-key': KEY });
  });

  it('cuts a browser’s name longer than any browser’s, and keeps it a header', () => {
    const long = visitorHeaders(visitor({ 'user-agent': `é${'a'.repeat(900)}` }), KEY);
    expect(long['x-visitor-agent']).toBe('a'.repeat(500));
    expect(visitorOf(fromSite({ 'x-visitor-agent': 'b'.repeat(900) }), KEY).userAgent).toHaveLength(
      500,
    );
  });
});
