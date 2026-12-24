import type { Site } from '@starter/api-types';
import { splitLocale } from '@starter/shared';
import { createContext, type RouterContextProvider } from 'react-router';
import { siteApi } from './api.server';
import { notFound } from './not-found.server';
import { isOpen, type SitePageKey } from './options';

type At = { context: Readonly<RouterContextProvider>; request: Request };

/** The site's details, asked for once a request by whichever of its loaders needs them first. */
const SiteAnswer = createContext<(() => Promise<Site>) | null>(null);

/** The root's middleware sets it: every loader of the request reads the same answer. */
export function rememberSite({ context, request }: At) {
  const { locale } = splitLocale(new URL(request.url).pathname);
  let asked: Promise<Site> | null = null;
  context.set(SiteAnswer, () => (asked ??= siteApi(locale).details({ locale })));
}

export function siteOf(at: At): Promise<Site> {
  if (!at.context.get(SiteAnswer)) rememberSite(at);
  return at.context.get(SiteAnswer)!();
}

/**
 * One of the site's own pages, before its loader does anything: one the staff closed answers as an
 * address with nothing on it (a redirect of the admin's, else 404).
 */
export async function openPage(key: SitePageKey, at: At): Promise<Site> {
  const site = await siteOf(at);
  if (!isOpen(site.options, key)) throw await notFound(siteApi(site.locale), at.request);
  return site;
}
