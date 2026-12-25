import type { Locale } from '@rawasi/shared';
import type { Site } from '@starter/api-types';
import { ICON_PATHS, type IconName } from '@starter/tokens';
import { createContext, useContext } from 'react';

/** What the root route loads for every page: the site's details in the page's language. */
export interface RootData {
  locale: Locale;
  site: Site;
  /** The site's own address (SITE_URL), for absolute links in the `<head>`. */
  siteUrl: string;
  /** The day the page was made on, in Riyadh (`useToday`). */
  today: string;
}

/** The site's details, wherever they are needed; in the studio, as they are being changed. */
export const SiteDetails = createContext<Site | null>(null);
export const useSite = (): Site | null => useContext(SiteDetails);

/** An icon chosen in the admin, by name; a star for one this site does not draw. */
export const iconName = (name: string): IconName =>
  Object.hasOwn(ICON_PATHS, name) ? (name as IconName) : 'star';

/** Posts on a page of the blog: two or three to a row. */
export const POSTS_PER_PAGE = 12;

/** A `?page=` as a page number (1 when absent), or null when it is not one. */
export function pageNumber(value: string | null): number | null {
  if (value === null || value === '') return 1;
  if (!/^\d{1,6}$/.test(value)) return null;
  const page = Number(value);
  return page >= 1 ? page : null;
}
