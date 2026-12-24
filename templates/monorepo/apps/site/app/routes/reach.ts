import { contactHref } from '@rawasi/cms';
import { splitLocale } from '@starter/shared';
import type { Route } from './+types/reach';
import { siteApi } from '../lib/api.server';
import { CACHE } from '../lib/cache';
import { notFound } from '../lib/not-found.server';
import { siteOf } from '../lib/site.server';

/**
 * `/whatsapp` (`?text=` starts the message), `/call` and `/email`: to the number or the address the
 * settings hold, so what is printed or shared keeps working when it changes; 404 while they hold none.
 */
export async function loader({ request, context }: Route.LoaderArgs): Promise<Response> {
  const url = new URL(request.url);
  const { locale, path } = splitLocale(url.pathname);
  const to = contactHref(`${path}${url.search}`, await siteOf({ request, context }));
  if (!to) throw await notFound(siteApi(locale), request);
  return new Response(null, {
    status: 302,
    headers: { Location: to, 'Cache-Control': CACHE.page },
  });
}
