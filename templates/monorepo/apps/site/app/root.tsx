import { businessToday, localeDirection } from '@rawasi/shared';
import { sitePaths, splitLocale } from '@starter/shared';
import type { ReactNode } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useMatches,
  useRouteLoaderData,
  type ShouldRevalidateFunctionArgs,
} from 'react-router';
import type { Route } from './+types/root';
import './app.css';
import { Problem } from './components/Problem';
import { Shell } from './components/Shell';
import { StudioProvider } from './components/studio';
import { useStudio } from './components/useStudio';
import { AnalyticsTags, VerificationTags } from './components/Tags';
// rawasi:feature marketing
import { useArrivals } from './lib/arrivals';
// rawasi:end marketing
import { CACHE } from './lib/cache';
import { env } from './lib/env.server';
import { stringsFor, useLocale } from './lib/i18n';
import { fontsHref, lookCss, themeColor } from './lib/look';
import { useMoments } from './lib/moments';
import { isClosed, isOpen, isStaffPage } from './lib/options';
import { metaFor } from './lib/seo';
import type { RootData } from './lib/site';
import { rememberSite, siteOf } from './lib/site.server';
import { useVisits } from './lib/visits';

export const links: Route.LinksFunction = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
];

/**
 * The site's details are asked for once a request, whoever needs them. While the staff have closed
 * the site, its pages answer 503 («come back later»): search engines keep them, no cache the sign.
 */
export const middleware: Route.MiddlewareFunction[] = [
  async ({ url, context }, next) => {
    const at = { url, context };
    rememberSite(at);
    const response = await next();
    if (!response.headers.get('Content-Type')?.startsWith('text/html')) return response;
    const site = await siteOf(at).catch(() => null);
    if (!isClosed(site?.options, url.pathname)) return response;
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', CACHE.none);
    headers.set('Retry-After', '3600');
    return new Response(response.body, { status: 503, headers });
  },
];

/** The site's details in the page's language (its address says which), for every page. */
export async function loader({ url, context }: Route.LoaderArgs): Promise<RootData> {
  const { locale } = splitLocale(url.pathname);
  const site = await siteOf({ url, context });
  return { locale, site, siteUrl: env.SITE_URL, today: businessToday(new Date()) };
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
  const words = stringsFor(locale, loaderData?.site);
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
  const site = useRouteLoaderData<typeof loader>('root')?.site;
  const words = stringsFor(locale, site);
  const { pathname } = useLocation();
  const measured = site && !isStaffPage(pathname) && !isClosed(site.options, pathname);
  const icon = site?.look.icon;
  return (
    // The script below adds `js` before anything is drawn.
    <html lang={locale} dir={localeDirection(locale)} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={themeColor(site?.look)} />
        <script
          dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }}
        />
        {icon ? (
          <>
            <link rel="icon" type={icon.mime} href={icon.url} />
            <link rel="apple-touch-icon" href={icon.url} />
          </>
        ) : (
          <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        )}
        <link rel="stylesheet" href={fontsHref(site?.look)} />
        {site && <VerificationTags codes={site.seo.verification} />}
        <Meta />
        <Links />
        {site && <style dangerouslySetInnerHTML={{ __html: lookCss(site.look) }} />}
        {measured && <AnalyticsTags tracking={site.tracking} />}
        {site && isOpen(site.options, 'blog') && (
          <link
            rel="alternate"
            type="application/rss+xml"
            title={words.footer.rss}
            href={sitePaths.rss(locale)}
          />
        )}
      </head>
      <body className="bg-ground text-ink">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** The studio's own route data when the page on screen is the studio. */
function useStudioRoute(): { admin: string } | null {
  const last = useMatches().at(-1);
  const studio = (last?.handle as { studio?: boolean } | undefined)?.studio;
  return studio ? ((last?.loaderData as { admin: string } | undefined) ?? null) : null;
}

export default function App({ loaderData }: Route.ComponentProps) {
  const { options, tracking } = loaderData.site;
  const counted = !isClosed(options, useLocation().pathname);
  useVisits(counted);
  useMoments(tracking.codes);
  // rawasi:feature marketing
  useArrivals(tracking.consent.mode, counted);
  // rawasi:end marketing
  const studio = useStudioRoute();
  if (studio)
    return (
      <StudioProvider admin={studio.admin}>
        <Worn data={loaderData} />
      </StudioProvider>
    );
  return <Worn data={loaderData} />;
}

/** The site in its identity; in the studio, in the one being tried on. */
function Worn({ data }: { data: RootData }) {
  const tried = useStudio()?.site;
  const site = tried ? { ...data.site, ...tried } : data.site;
  return (
    <>
      {tried?.look && (
        <>
          <link rel="stylesheet" href={fontsHref(tried.look)} precedence="default" />
          <style dangerouslySetInnerHTML={{ __html: lookCss(tried.look) }} />
        </>
      )}
      <Shell data={{ ...data, site }}>
        <Outlet />
      </Shell>
    </>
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
