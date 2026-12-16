import { isHttpError } from '@rawasi/http';
import type { Locale } from '@rawasi/shared';
import type { SiteApi } from '@starter/api-client';
import { sitePaths } from '@starter/shared';
import { redirect } from 'react-router';
import { CACHE } from './cache';

/**
 * A `Location` the HTTP header can carry: characters outside printable ASCII (Arabic letters,
 * spaces) percent-encoded, what is already encoded (`%D9%85`) left as it is.
 */
export function asciiLocation(location: string): string {
  return location.replace(/[^\x21-\x7e]+/gu, (run) => {
    try {
      return encodeURI(run);
    } catch {
      return '';
    }
  });
}

/** The 404 a loader throws: the root's error boundary draws the "not found" page. */
export function notFoundResponse(): Response {
  return new Response('Not Found', { status: 404, headers: { 'Cache-Control': CACHE.page } });
}

/** Where a redirect the admin added sends this path, or null. */
async function redirectFor(client: SiteApi, pathname: string): Promise<string | null> {
  try {
    return (await client.redirect(pathname)).to;
  } catch (e) {
    if (isHttpError(e) && e.status === 404) return null;
    throw e;
  }
}

/**
 * What an address with nothing on it answers: a 301 to where the admin's redirect sends it (a
 * path on the site, or an address elsewhere), else 404. A loader throws the result.
 */
export async function notFound(client: SiteApi, request: Request): Promise<Response> {
  const to = await redirectFor(client, new URL(request.url).pathname);
  return to ? redirect(asciiLocation(to), 301) : notFoundResponse();
}

/** The current slug of an entry whose old address was asked for (`CMS_MOVED`), or null. */
function movedTo(error: unknown): string | null {
  if (!isHttpError(error)) return null;
  const moved = error.errors.find((e) => e.code === 'CMS_MOVED');
  const slug = moved?.meta?.slug;
  return typeof slug === 'string' && slug ? slug : null;
}

/**
 * A page's or a post's loader failed: a 404 for an entry that moved is a 301 to its new address
 * (the query kept); any other 404 is `notFound` (the admin's redirects, else 404). Other errors
 * (the API down) are thrown again, for the error page.
 */
export async function missing(
  error: unknown,
  at: { client: SiteApi; request: Request; locale: Locale; kind: 'page' | 'post' },
): Promise<Response> {
  if (!isHttpError(error) || error.status !== 404) throw error;
  const slug = movedTo(error);
  if (slug) {
    const path =
      at.kind === 'post' ? sitePaths.post(at.locale, slug) : sitePaths.page(at.locale, slug);
    return redirect(asciiLocation(`${path}${new URL(at.request.url).search}`), 301);
  }
  return notFound(at.client, at.request);
}
