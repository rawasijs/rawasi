// @vitest-environment node
import { HttpError } from '@rawasi/http';
import type { SiteApi } from '@starter/api-client';
import { describe, expect, it, vi } from 'vitest';
import { asciiLocation, missing, movedTo, notFound, samePath } from './not-found.server';

/** The API's 404 body, as `@rawasi/http` reads it. */
const apiError = (status: number, code: string, meta?: Record<string, unknown>) =>
  HttpError.fromBody(status, {
    statusCode: status,
    error: 'Not Found',
    message: code,
    errors: [{ code, message: code, ...(meta ? { meta } : {}) }],
    timestamp: '2026-12-16T09:00:00.000Z',
    path: '/api/v1/site/posts/x',
    requestId: 'r1',
  });

/** A site client whose redirect lookup answers `to` (null: none, 404). */
function siteWith(to: string | null | Error) {
  const redirect = vi.fn((path: string) => {
    void path;
    if (to instanceof Error) return Promise.reject(to);
    return to === null ? Promise.reject(apiError(404, 'NOT_FOUND')) : Promise.resolve({ to });
  });
  const reported = vi.fn().mockResolvedValue(undefined);
  const client = { redirect, missing: reported } as unknown as SiteApi;
  return { client, redirect, reported };
}

/** A visitor's request, from the page that led there. */
const asked = (headers: Record<string, string> = {}) =>
  new Request('http://site.internal/', { headers: { 'user-agent': 'Mozilla/5.0', ...headers } });

describe('a page or a post that is not there', () => {
  it('sends a moved post to its new address with 301, the slug encoded and the query kept', async () => {
    const { client, redirect } = siteWith(null);
    const res = await missing(
      apiError(404, 'CMS_MOVED', { slug: 'أهلا-بكم', path: '/blog/أهلا-بكم' }),
      {
        client,
        request: asked(),
        url: new URL('https://acme.sa/blog/old?utm_source=x'),
      },
    );
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe(
      `/blog/${encodeURIComponent('أهلا-بكم')}?utm_source=x`,
    );
    expect(redirect).not.toHaveBeenCalled();
  });

  it('keeps a moved English page in English', async () => {
    const { client } = siteWith(null);
    const res = await missing(
      apiError(404, 'CMS_MOVED', { slug: 'about-us', path: '/en/about-us' }),
      {
        client,
        request: asked(),
        url: new URL('https://acme.sa/en/about'),
      },
    );
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('/en/about-us');
  });

  it('follows a redirect the admin added (301), its Arabic path percent-encoded', async () => {
    const { client, redirect } = siteWith('/من-نحن');
    const res = await missing(apiError(404, 'NOT_FOUND'), {
      client,
      request: asked(),
      url: new URL('https://acme.sa/about-us.html'),
    });
    expect(redirect).toHaveBeenCalledWith('/about-us.html');
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe(encodeURI('/من-نحن'));
  });

  it('sends a redirect to an address elsewhere as it is', async () => {
    const { client } = siteWith('https://shop.example.com/sale?x=1');
    const res = await notFound(client, new URL('https://acme.sa/old/shop'));
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('https://shop.example.com/sale?x=1');
  });

  it('asks the redirects with the path as it arrived (encoded)', async () => {
    const { client, redirect } = siteWith(null);
    await notFound(client, new URL(`https://acme.sa/${encodeURIComponent('قديم')}/صفحة`));
    expect(redirect).toHaveBeenCalledWith(
      `/${encodeURIComponent('قديم')}/${encodeURIComponent('صفحة')}`,
    );
  });

  it('answers 404 when nothing leads anywhere, kept a minute by a CDN', async () => {
    const { client } = siteWith(null);
    const res = await missing(apiError(404, 'NOT_FOUND'), {
      client,
      request: asked(),
      url: new URL('https://acme.sa/nothing'),
    });
    expect(res.status).toBe(404);
    expect(res.headers.get('Location')).toBeNull();
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=60');
  });

  it('sends a page asked for in another folder to its own address, but for the admin’s redirect', async () => {
    const url = new URL('https://acme.sa/work/web?utm_source=x');
    const { client } = siteWith(null);
    const res = await movedTo(client, url, '/services/web');
    expect([res.status, res.headers.get('Location')]).toEqual([301, '/services/web?utm_source=x']);
    const sent = await movedTo(siteWith('/offers').client, url, '/services/web');
    expect(sent.headers.get('Location')).toBe('/offers');

    expect(samePath(`/${encodeURIComponent('خدمات')}/web`, '/خدمات/web/')).toBe(true);
    expect(samePath('/services/web', '/web')).toBe(false);
    expect(samePath('/', '/home')).toBe(false);
  });

  it('tells the admin an address was asked for in vain, by people alone', async () => {
    const at = new URL('https://acme.sa/old-services?ref=1');
    const { client, reported } = siteWith(null);
    await notFound(client, at, asked({ referer: 'https://example.com/links' }));
    expect(reported).toHaveBeenCalledWith({
      path: '/old-services',
      referrer: 'https://example.com/links',
    });
    await notFound(client, at, asked({ 'user-agent': 'Googlebot/2.1' }));
    // A page the site has and keeps closed is not one it lacks.
    await notFound(client, at);
    expect(reported).toHaveBeenCalledTimes(1);

    const led = siteWith('/services');
    await notFound(led.client, at, asked());
    expect(led.reported).not.toHaveBeenCalled();
    // The admin's count being down changes nothing for the visitor.
    reported.mockRejectedValue(new Error('down'));
    expect((await notFound(client, at, asked())).status).toBe(404);
  });

  it('throws any other failure again, for the error page', async () => {
    const { client } = siteWith(null);
    const down = apiError(503, 'SERVICE_UNAVAILABLE');
    await expect(
      missing(down, {
        client,
        request: asked(),
        url: new URL('https://acme.sa/x'),
      }),
    ).rejects.toBe(down);
    const failing = siteWith(apiError(500, 'INTERNAL_ERROR'));
    await expect(notFound(failing.client, new URL('https://acme.sa/x'))).rejects.toBeInstanceOf(
      HttpError,
    );
  });

  it('makes a Location header ASCII, leaving what is encoded', () => {
    expect(asciiLocation('/من نحن')).toBe('/%D9%85%D9%86%20%D9%86%D8%AD%D9%86');
    expect(asciiLocation('/%D9%85?q=1#a')).toBe('/%D9%85?q=1#a');
    expect(asciiLocation('https://example.com/path')).toBe('https://example.com/path');
  });
});
