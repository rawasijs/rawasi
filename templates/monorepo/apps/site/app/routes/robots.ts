import { LOCALE } from '@starter/shared';
import { siteApi } from '../lib/api.server';
import { env } from '../lib/env.server';
import { robotsResponse } from '../lib/feeds.server';

/** `/robots.txt`: all open but previews; where the sitemap is. */
export function loader() {
  return robotsResponse(siteApi(LOCALE), env.SITE_URL);
}
