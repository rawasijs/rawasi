import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { sitePaths, splitLocale } from '@starter/shared';

const KEY = 'visit';

/** Crawlers, link previews and monitors, by the name they give. */
export const isRobot = (userAgent: string | null) =>
  !userAgent ||
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|lighthouse|headless|monitor/i.test(
    userAgent,
  );

/** Whether this is the first page since the tab was opened. Only a «1» is kept, for the tab. */
function firstPage(): boolean {
  try {
    if (sessionStorage.getItem(KEY)) return false;
    sessionStorage.setItem(KEY, '1');
  } catch {
    // No storage: each page counts as a visit of its own.
  }
  return true;
}

/**
 * Tells the site's server that a page was seen, for the admin's count. A preview or the admin's
 * studio is not one, nor the sign of a closed site (`counted`).
 */
export function useVisits(counted = true) {
  const { pathname } = useLocation();
  useEffect(() => {
    const { locale } = splitLocale(pathname);
    const own = pathname.slice(sitePaths.home(locale).replace(/\/$/, '').length);
    if (!counted || /^\/(preview|studio)\b/.test(own)) return;
    navigator.sendBeacon?.('/visit', new URLSearchParams({ new: firstPage() ? '1' : '0' }));
  }, [pathname, counted]);
}
