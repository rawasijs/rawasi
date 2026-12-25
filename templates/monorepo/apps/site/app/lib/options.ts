import { whatsappHref } from '@rawasi/cms';
import type { Site } from '@starter/api-types';

type Options = Site['options'];
/** The site's own pages the staff may close, and give a title and a line of their own. */
export type SitePageKey = Options['pages'][number]['key'];

const pageIn = (options: Options | undefined, key: SitePageKey) =>
  options?.pages.find((p) => p.key === key);

/** Whether one of the site's own pages is open: until the staff close it. */
export const isOpen = (options: Options | undefined, key: SitePageKey): boolean =>
  pageIn(options, key)?.enabled ?? true;

/** A page's title and the line under it: the staff's words, else the site's own. */
export function pageWords(
  options: Options | undefined,
  key: SitePageKey,
  usual: { title: string; subtitle?: string },
): { title: string; subtitle: string } {
  const page = pageIn(options, key);
  return { title: page?.title || usual.title, subtitle: page?.intro || (usual.subtitle ?? '') };
}

/** The chat the button on every page opens, and its words (null: the site's own); null for none. */
export function whatsappChat(
  site: Pick<Site, 'whatsapp' | 'options'>,
): { href: string; label: string | null } | null {
  const { enabled, label, message } = site.options.whatsapp;
  if (!site.whatsapp || !enabled) return null;
  return { href: whatsappHref(site.whatsapp, message ?? ''), label };
}

/**
 * The staff's previews and the admin's studio: open while the whole site is closed, counted as no
 * visit, and seen by no outside tag (a preview's address is the key to it).
 */
export const isStaffPage = (pathname: string): boolean =>
  /^\/(en\/)?(preview|studio)(\/|$)/.test(pathname);

/** Whether visitors read the closed sign in place of this address. */
export const isClosed = (options: Options | undefined, pathname: string): boolean =>
  !!options?.closed.enabled && !isStaffPage(pathname);
