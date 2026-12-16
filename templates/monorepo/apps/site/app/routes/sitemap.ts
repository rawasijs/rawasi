import { siteApi } from '../lib/api.server';
import { env } from '../lib/env.server';
import { sitemapResponse } from '../lib/feeds.server';

/** `/sitemap.xml`: every published address in both languages, with its translations. */
export function loader() {
  return sitemapResponse(siteApi('ar'), env.SITE_URL);
}
