/** The site server's settings, read once from the environment (`.env.example` lists them). */
export interface SiteEnv {
  /** The API as this server reaches it: `http://api:3000/api/v1`. */
  API_URL: string;
  /** This site's public address, no trailing slash: canonical links, sitemap, feeds. */
  SITE_URL: string;
  /** The admin's address (the API's APP_URL): the only one that may open this site's studio. */
  APP_URL: string;
  /** The key this server and the API share (its SITE_API_KEY); null: the API cannot tell visitors apart. */
  SITE_API_KEY: string | null;
  /** The proxies in front of this server: which address of `X-Forwarded-For` is the visitor's. */
  TRUST_PROXY_HOPS: number;
}

type Address = 'API_URL' | 'SITE_URL' | 'APP_URL';
const DEFAULTS: Record<Address, string> = {
  API_URL: 'http://localhost:3000/api/v1',
  SITE_URL: 'http://localhost:5174',
  APP_URL: 'http://localhost:5173',
};

function address(name: Address, value: string | undefined): string {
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

/** One: the proxy that ends TLS, which every site has in front of it. */
function hops(value: string | undefined): number {
  const n = Number(value?.trim() || 1);
  if (!Number.isInteger(n) || n < 0) throw new Error(`TRUST_PROXY_HOPS is not a count: ${value}`);
  return n;
}

/** The settings from `source` (the process's environment), checked: a wrong one stops the server. */
export function readEnv(source: Record<string, string | undefined>): SiteEnv {
  return {
    API_URL: address('API_URL', source.API_URL),
    SITE_URL: address('SITE_URL', source.SITE_URL),
    APP_URL: new URL(address('APP_URL', source.APP_URL)).origin,
    SITE_API_KEY: source.SITE_API_KEY?.trim() || null,
    TRUST_PROXY_HOPS: hops(source.TRUST_PROXY_HOPS),
  };
}

export const env: SiteEnv = readEnv(process.env);
