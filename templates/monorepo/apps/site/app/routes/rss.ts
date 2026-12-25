import { splitLocale } from '@starter/shared';
import type { Route } from './+types/rss';
import { siteApi } from '../lib/api.server';
import { env } from '../lib/env.server';
import { rssResponse } from '../lib/feeds.server';
import { openPage } from '../lib/site.server';

/** `/rss.xml` (Arabic) and `/en/rss.xml`: the language's newest posts, whole, while the blog is open. */
export async function loader({ url, context }: Route.LoaderArgs) {
  const { locale } = splitLocale(url.pathname);
  const site = await openPage('blog', { url, context });
  return rssResponse(siteApi(locale), env.SITE_URL, site);
}
