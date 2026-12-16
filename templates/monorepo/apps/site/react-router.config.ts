import type { Config } from '@react-router/dev/config';

/**
 * Where a form may be posted from (the contact form): this site's own host, from SITE_URL when the
 * site is built. Behind a proxy that ends TLS, the server sees `http://` while browsers send
 * `Origin: https://…`, and React Router refuses a POST from an origin it does not know. Without
 * SITE_URL, only the server's own origin is accepted.
 */
function actionOrigins(siteUrl: string | undefined): string[] | undefined {
  if (!siteUrl) return undefined;
  try {
    return [new URL(siteUrl).host];
  } catch {
    return undefined;
  }
}

/** Rendered on the server for every request: search engines and link previews read the HTML. */
export default {
  appDirectory: 'app',
  ssr: true,
  allowedActionOrigins: actionOrigins(process.env.SITE_URL),
} satisfies Config;
