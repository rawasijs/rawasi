import { isActiveHref, isExternalHref, safeHref } from '@rawasi/cms';

/** A path as people read it (`/من-نحن`): addresses arrive percent-encoded, menus hold them plain. */
export function decodePath(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

/** Whether a menu's link is the page shown, or one under it: it is marked `aria-current`. */
export function isCurrent(href: string, pathname: string): boolean {
  return isActiveHref(decodePath(href), decodePath(pathname));
}

/**
 * How a link from the content is drawn: a page of the site (`internal`, followed without a reload;
 * `document` for a file such as /rss.xml), an address elsewhere (`external`, a new tab), or a
 * `mailto:`, `tel:` or `#anchor` link (`plain`). Null for what a page must not carry.
 */
export type HrefKind = 'internal' | 'document' | 'external' | 'plain';

export function hrefKind(href: string): { href: string; kind: HrefKind } | null {
  const safe = safeHref(href);
  if (!safe) return null;
  if (safe.startsWith('/')) {
    const path = safe.split(/[?#]/)[0] ?? safe;
    return { href: safe, kind: /\.[a-z0-9]+$/i.test(path) ? 'document' : 'internal' };
  }
  return { href: safe, kind: isExternalHref(safe) ? 'external' : 'plain' };
}

/** `https://wa.me/9665…`: a WhatsApp chat with a number written `+9665…`. */
export const whatsappHref = (number: string) => `https://wa.me/${number.replace(/\D/g, '')}`;

/** A `tel:` link: the digits and a leading +. */
export const telHref = (number: string) => `tel:${number.replace(/[^\d+]/g, '')}`;
