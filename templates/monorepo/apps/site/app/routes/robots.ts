import { env } from '../lib/env.server';
import { robotsResponse } from '../lib/feeds.server';

/** `/robots.txt`: all open but previews; where the sitemap is. */
export function loader() {
  return robotsResponse(env.SITE_URL);
}
