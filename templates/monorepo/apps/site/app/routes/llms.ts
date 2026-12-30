import { siteApi } from '../lib/api.server';
import { env } from '../lib/env.server';
import { llmsResponse } from '../lib/llms.server';

/** `/llms.txt`: what the site is and which pages say it, for AI assistants. */
export function loader() {
  return llmsResponse(siteApi('en'), env.SITE_URL);
}
