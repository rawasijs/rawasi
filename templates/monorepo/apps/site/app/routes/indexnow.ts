import { isHttpError } from '@rawasi/http';
import { LOCALE } from '@starter/shared';
import { siteApi } from '../lib/api.server';
import { indexNowResponse } from '../lib/feeds.server';

/** `/indexnow.txt`: the key search engines check the site's announcements by. */
export function loader() {
  return indexNowResponse(siteApi(LOCALE)).catch((e: unknown) => {
    if (isHttpError(e) && e.status === 404) return new Response('Not found', { status: 404 });
    throw e;
  });
}
