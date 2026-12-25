import { safeHref } from '@rawasi/cms';

/**
 * A path as redirects match it: decoded (an Arabic path arrives percent-encoded), without its
 * query, its fragment or a trailing slash. Null for what is not a path on the site.
 */
export function redirectPath(raw: string): string | null {
  let path = raw.trim().split(/[?#]/)[0] ?? '';
  try {
    path = decodeURIComponent(path);
  } catch {
    // A stray `%`: the path as it was typed.
  }
  if (!path.startsWith('/') || path.startsWith('//') || /[\s\\]/.test(path)) return null;
  // `/%00`: no database keeps such a path, nor looks for one.
  if (path.includes('\0')) return null;
  return path.replace(/\/+$/, '') || '/';
}

/**
 * Where a redirect may send: a path on the site (its path part as `redirectPath` reads it, its
 * query kept) or an https/http address.
 */
export function redirectTarget(raw: string): string | null {
  const href = safeHref(raw);
  if (!href || href.startsWith('#') || /^(mailto|tel):/i.test(href)) return null;
  if (!href.startsWith('/')) return href;
  const [, path = '', rest = ''] = /^([^?#]*)(.*)$/.exec(href) ?? [];
  const clean = redirectPath(path);
  return clean ? `${clean}${rest}` : null;
}
