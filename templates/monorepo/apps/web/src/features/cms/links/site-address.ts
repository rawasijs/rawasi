import { hrefOfPath, sitePathOf } from '@rawasi/cms';

/**
 * An address of the site itself, pasted whole from the browser (`https://acme.sa/من-نحن#team`), as
 * the path a link keeps: it goes with the site to another domain, and is known to lead to its page.
 * Null for an address elsewhere.
 */
export function insideSite(typed: string, siteUrl: string | undefined): string | null {
  if (!siteUrl) return null;
  try {
    const url = new URL(typed.trim());
    if (url.origin !== new URL(siteUrl).origin) return null;
    const path = sitePathOf(url.pathname);
    return path && `${hrefOfPath(path)}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
