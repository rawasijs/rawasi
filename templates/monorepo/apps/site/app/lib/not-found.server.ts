import { isHttpError } from '@rawasi/http';
import type { SiteApi } from '@starter/api-client';
import { redirect } from 'react-router';
import { CACHE } from './cache';
import { isRobot } from './visits';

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

/** Counts an address asked for in vain, for the admin. A robot's asking is not; nobody waits. */
function report(client: SiteApi, request: Request, path: string): void {
  if (isRobot(request.headers.get('user-agent'))) return;
  const referrer = request.headers.get('referer');
  client
    .missing({
      path: path.slice(0, 2000),
      ...(referrer ? { referrer: referrer.slice(0, 2000) } : {}),
    })
    .catch(() => undefined);
}

/**
 * What an address with nothing on it answers: a 301 to where the admin's redirect sends it (a
 * path on the site, or an address elsewhere), else 404. A loader throws the result. `asked` is the
 * request for an address the site does not have, which the admin is told of; left out for one it
 * has and keeps closed.
 */
export async function notFound(client: SiteApi, url: URL, asked?: Request): Promise<Response> {
  const to = await redirectFor(client, url.pathname);
  if (to) return redirect(asciiLocation(to), 301);
  if (asked) report(client, asked, url.pathname);
  return notFoundResponse();
}

/** Whether two paths are one address, however each is written (encoded or not, a slash at its end). */
export function samePath(a: string, b: string): boolean {
  const plain = (path: string) => {
    try {
      return decodeURIComponent(path).replace(/\/+$/, '');
    } catch {
      return path;
    }
  };
  return plain(a) === plain(b);
}

/**
 * A page asked for at an address that is not its own: a 301 to where the admin's redirect sends
 * that address, else to the page's own `path` (the query kept).
 */
export async function movedTo(client: SiteApi, url: URL, path: string): Promise<Response> {
  const to = (await redirectFor(client, url.pathname)) ?? `${path}${url.search}`;
  return redirect(asciiLocation(to), 301);
}

/** The current path of an entry whose old address was asked for (`CMS_MOVED`), or null. */
function pathOfMoved(error: unknown): string | null {
  if (!isHttpError(error)) return null;
  const moved = error.errors.find((e) => e.code === 'CMS_MOVED');
  const path = moved?.meta?.path;
  return typeof path === 'string' && path.startsWith('/') ? path : null;
}

/**
 * A page's or a post's loader failed: a 404 for an entry that moved is a 301 to its new address
 * (the query kept); any other 404 is `notFound` (the admin's redirects, else 404). Other errors
 * (the API down) are thrown again, for the error page.
 */
export async function missing(
  error: unknown,
  at: { client: SiteApi; request: Request; url: URL },
): Promise<Response> {
  if (!isHttpError(error) || error.status !== 404) throw error;
  const path = pathOfMoved(error);
  if (path) return redirect(asciiLocation(`${path}${at.url.search}`), 301);
  return notFound(at.client, at.url, at.request);
}
