import { sourceIn } from '@rawasi/marketing';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { sourceNow } from '../lib/arrivals';
import { useSite } from '../lib/site';

/**
 * Where the visitor came from, sent with a form: what its address says of itself and, in a browser
 * with script, what was kept from the page they arrived on.
 */
export function SourceField() {
  const { pathname, search } = useLocation();
  const mode = useSite()?.tracking.consent.mode ?? 'ask';
  const field = useRef<HTMLInputElement>(null);
  const here = JSON.stringify({ ...sourceIn(search), landingPath: pathname });
  useEffect(() => {
    if (field.current) field.current.value = JSON.stringify(sourceNow({ pathname, search }, mode));
  }, [pathname, search, mode, here]);
  return <input ref={field} type="hidden" name="source" defaultValue={here} />;
}
