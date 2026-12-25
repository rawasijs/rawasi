import { LOCALE } from '@starter/shared';
import type { Route } from './+types/arrival';
import { siteApi } from '../lib/api.server';
import { countArrival } from '../lib/arrivals';
import { isRobot } from '../lib/visits';

/** `POST /arrival`: what brought a visit, or that it pressed WhatsApp (`useArrivals`). Never an error. */
export async function action({ request }: Route.ActionArgs) {
  if (!isRobot(request.headers.get('user-agent')))
    await countArrival(siteApi(LOCALE, request).marketing, await request.formData()).catch(
      () => undefined,
    );
  return new Response(null, { status: 204 });
}
