import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./env.server', () => ({
  env: { API_URL: 'http://api.test/api/v1', SITE_API_KEY: 'the-shared-key', TRUST_PROXY_HOPS: 1 },
}));
import { siteApi } from './api.server';

/** What the API is sent. */
function calls() {
  const fetch = vi.fn((_url: string | URL | Request, _init?: RequestInit) =>
    Promise.resolve(new Response(null, { status: 204 })),
  );
  vi.stubGlobal('fetch', fetch);
  return () => new Headers(fetch.mock.calls[0]![1]!.headers);
}

describe('the site server’s calls to the API', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('says which visitor a call is for, where it is one of theirs', async () => {
    const headers = calls();
    const visitor = new Request('https://acme.sa/visit', {
      method: 'POST',
      headers: { 'x-forwarded-for': '10.9.9.9, 203.0.113.7', 'user-agent': 'Safari/17' },
    });
    await siteApi('ar', visitor).visited({ isNew: true });
    expect(headers().get('x-site-key')).toBe('the-shared-key');
    expect(headers().get('x-visitor-ip')).toBe('203.0.113.7');
    expect(headers().get('x-visitor-agent')).toBe('Safari/17');
    expect(headers().get('accept-language')).toBe('ar');
  });

  it('names nobody in a call of its own', async () => {
    const headers = calls();
    await siteApi('en').visited({ isNew: true });
    expect(headers().has('x-site-key')).toBe(false);
    expect(headers().has('x-visitor-ip')).toBe(false);
  });
});
