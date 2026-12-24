import { LOCALE } from '@starter/shared';
import type { Route } from './+types/visit';
import { siteApi } from '../lib/api.server';
import { isRobot } from '../lib/visits';

/**
 * `POST /visit`: a page was seen (`useVisits`). Counted from the browser, since a CDN may have
 * answered the page itself; a robot is not a visitor. Never an error: nobody is waiting for it.
 */
export async function action({ request }: Route.ActionArgs) {
  if (!isRobot(request.headers.get('user-agent'))) {
    const isNew = (await request.formData()).get('new') === '1';
    await siteApi(LOCALE, request)
      .visited({ isNew })
      .catch(() => undefined);
  }
  return new Response(null, { status: 204 });
}
