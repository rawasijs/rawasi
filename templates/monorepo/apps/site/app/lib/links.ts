import { contactHref, isActiveHref, isExternalHref, safeHref } from '@rawasi/cms';
import { useSite } from './site';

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
  // A part of a page (`/#services`) is not the page: it is never the one shown.
  return !href.includes('#') && isActiveHref(decodePath(href), decodePath(pathname));
}

/** Whether a link is to the terms or a policy: what stays under a page that shows no menus. */
export const isLegal = ({ label, href }: { label: string; href: string }): boolean =>
  /terms|policy|privacy|cookies|legal|شروط|أحكام|سياسة|خصوصية/i.test(
    `${label} ${decodePath(href)}`,
  );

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

/**
 * What a link from the content opens, or null when it opens nothing. One to the site's own WhatsApp,
 * phone or email (`/whatsapp`, `/call`, `/email`) leads where the settings say.
 */
export function useLinkTo(href: string): ReturnType<typeof hrefKind> {
  const site = useSite();
  const to = site ? contactHref(href, site) : href;
  return to === null ? null : hrefKind(to);
}
