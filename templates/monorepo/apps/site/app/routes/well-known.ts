import { wellKnown } from '../lib/well-known.server';
import type { Route } from './+types/well-known';

/** `/.well-known/oauth-…`: how an outside program signs in, as the API says it. */
export function loader({ params }: Route.LoaderArgs) {
  return wellKnown(params['*']);
}
