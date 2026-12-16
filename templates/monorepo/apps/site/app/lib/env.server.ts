/** The site server's settings, read once from the environment (`.env.example` lists them). */
export interface SiteEnv {
  /** The API as this server reaches it: `http://api:3000/api/v1`. */
  API_URL: string;
  /** This site's public address, no trailing slash: canonical links, sitemap, feeds. */
  SITE_URL: string;
}

const DEFAULTS: SiteEnv = {
  API_URL: 'http://localhost:3000/api/v1',
  SITE_URL: 'http://localhost:5174',
};

function address(name: keyof SiteEnv, value: string | undefined): string {
  const raw = value?.trim() || DEFAULTS[name];
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} is not an address: ${raw}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:')
    throw new Error(`${name} must be an http(s) address: ${raw}`);
  return raw.replace(/\/+$/, '');
}

/** The settings from `source` (the process's environment), checked: a wrong one stops the server. */
export function readEnv(source: Record<string, string | undefined>): SiteEnv {
  return {
    API_URL: address('API_URL', source.API_URL),
    SITE_URL: address('SITE_URL', source.SITE_URL),
  };
}

export const env: SiteEnv = readEnv(process.env);
