import { splitLocale } from '@starter/shared';
import type { Route } from './+types/not-found';
import { siteApi } from '../lib/api.server';
import { notFound } from '../lib/not-found.server';

/** An address no route has: the admin's redirect for it (301), else the 404 page. */
export async function loader({ request }: Route.LoaderArgs): Promise<never> {
  const { locale } = splitLocale(new URL(request.url).pathname);
  throw await notFound(siteApi(locale), request);
}

/** Never drawn (the loader always throws): the root's error boundary draws the 404 page. */
export default function NotFound() {
  return null;
}
