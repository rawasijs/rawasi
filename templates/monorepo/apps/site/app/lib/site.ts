import type { Locale } from '@rawasi/shared';
import type { Site } from '@starter/api-types';

/** What the root route loads for every page: the site's details in the page's language. */
export interface RootData {
  locale: Locale;
  site: Site;
  /** The site's own address (SITE_URL), for absolute links in the `<head>`. */
  siteUrl: string;
  /** This year in Riyadh, for the footer. */
  year: string;
}

/** Posts on a page of the blog: two or three to a row. */
export const POSTS_PER_PAGE = 12;

/** A `?page=` as a page number (1 when absent), or null when it is not one. */
export function pageNumber(value: string | null): number | null {
  if (value === null || value === '') return 1;
  if (!/^\d{1,6}$/.test(value)) return null;
  const page = Number(value);
  return page >= 1 ? page : null;
}
