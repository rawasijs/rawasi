import { businessToday, localeDirection } from '@rawasi/shared';
import { sitePaths, splitLocale } from '@starter/shared';
import { colors } from '@starter/tokens';
import type { ReactNode } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
  type ShouldRevalidateFunctionArgs,
} from 'react-router';
import type { Route } from './+types/root';
import './app.css';
import { Problem } from './components/Problem';
import { Shell } from './components/Shell';
import { siteApi } from './lib/api.server';
import { CACHE } from './lib/cache';
import { env } from './lib/env.server';
import { stringsFor, useLocale } from './lib/i18n';
import { metaFor } from './lib/seo';
import type { RootData } from './lib/site';

const FONTS =
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Readex+Pro:wght@500;600;700&display=swap';

export const links: Route.LinksFunction = () => [
  { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
  { rel: 'stylesheet', href: FONTS },
];

/** The site's details in the page's language (its address says which), for every page. */
export async function loader({ request }: Route.LoaderArgs): Promise<RootData> {
  const { locale } = splitLocale(new URL(request.url).pathname);
  const site = await siteApi(locale).details({ locale });
  return { locale, site, siteUrl: env.SITE_URL, year: businessToday(new Date()).slice(0, 4) };
}

/** The site's details change rarely: loaded again only when the language does. */
export function shouldRevalidate({ currentUrl, nextUrl }: ShouldRevalidateFunctionArgs) {
  return splitLocale(currentUrl.pathname).locale !== splitLocale(nextUrl.pathname).locale;
}

/** Pages set their own; an error page is never kept (a 404 says how long it may be). */
export function headers({ errorHeaders }: Route.HeadersArgs) {
  return { 'Cache-Control': errorHeaders?.get('Cache-Control') ?? CACHE.none };
}

/** Each page has its own tags; these are a missing or failed page's. */
export function meta({ loaderData, error, location }: Route.MetaArgs) {
  const locale = loaderData?.locale ?? splitLocale(location.pathname).locale;
  const words = stringsFor(locale);
  const title =
    isRouteErrorResponse(error) && error.status === 404 ? words.notFound.title : words.error.title;
  if (!loaderData) return [{ title }, { name: 'robots', content: 'noindex, nofollow' }];
  return metaFor({
    site: loaderData.site,
    siteUrl: loaderData.siteUrl,
    locale,
    path: location.pathname,
    title: error ? title : loaderData.site.name,
    noindex: Boolean(error),
  });
}

/** The document: its language and direction from the address, fonts, styles and scripts. */
export function Layout({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const words = stringsFor(locale);
  return (
    <html lang={locale} dir={localeDirection(locale)}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={colors.brand} />
        <Meta />
        <Links />
        <link
          rel="alternate"
          type="application/rss+xml"
          title={words.footer.rss}
          href={sitePaths.rss(locale)}
        />
      </head>
      <body className="bg-ground text-ink">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App({ loaderData }: Route.ComponentProps) {
  return (
    <Shell data={loaderData}>
      <Outlet />
    </Shell>
  );
}

/**
 * A page that is not there (404) or failed: inside the site's frame when its details loaded,
 * alone when they did not (the API is down). Never the error's own text.
 */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const data = useRouteLoaderData<typeof loader>('root');
  const problem = (
    <Problem kind={isRouteErrorResponse(error) && error.status === 404 ? 'notFound' : 'error'} />
  );
  if (data) return <Shell data={data}>{problem}</Shell>;
  return (
    <main id="main" className="min-h-dvh">
      {problem}
    </main>
  );
}
