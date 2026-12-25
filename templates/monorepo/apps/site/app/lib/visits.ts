import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { firstTime } from './once';
import { isStaffPage } from './options';

/** Crawlers, link previews and monitors, by the name they give. */
export const isRobot = (userAgent: string | null) =>
  !userAgent ||
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|lighthouse|headless|monitor/i.test(
    userAgent,
  );

/**
 * Tells the site's server that a page was seen, for the admin's count. A preview or the admin's
 * studio is not one, nor the sign of a closed site (`counted`).
 */
export function useVisits(counted = true) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!counted || isStaffPage(pathname)) return;
    navigator.sendBeacon?.('/visit', new URLSearchParams({ new: firstTime('visit') ? '1' : '0' }));
  }, [pathname, counted]);
}
