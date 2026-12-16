import { splitLocale } from '@starter/shared';
import type { Route } from './+types/rss';
import { siteApi } from '../lib/api.server';
import { env } from '../lib/env.server';
import { rssResponse } from '../lib/feeds.server';

/** `/rss.xml` (Arabic) and `/en/rss.xml`: the language's newest posts, whole. */
export function loader({ request }: Route.LoaderArgs) {
  const { locale } = splitLocale(new URL(request.url).pathname);
  return rssResponse(siteApi(locale), env.SITE_URL, locale);
}
