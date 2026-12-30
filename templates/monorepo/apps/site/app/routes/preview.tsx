import { isHttpError } from '@rawasi/http';
import type { Preview } from '@starter/api-types';
import { localePath, sitePaths, splitLocale } from '@starter/shared';
import { data, Link, redirect } from 'react-router';
import type { Route } from './+types/preview';
import { PageArticle, PostArticle } from '../components/Article';
import { Icon } from '../components/Icon';
import { siteApi } from '../lib/api.server';
import { CACHE, privateHeaders } from '../lib/cache';
import { stringsFor, useStrings } from '../lib/i18n';
import { receiveMessage } from '../lib/message.server';
import { metaFor } from '../lib/seo';

const NO_STORE = { 'Cache-Control': CACHE.none };

/**
 * A preview link from the admin (`/preview?token=…`): the page or the post as it is now, drafts
 * too, in its own language (an English entry moves to /en/preview). Never cached or indexed.
 */
export async function loader({ url }: Route.LoaderArgs) {
  const { locale } = splitLocale(url.pathname);
  const token = url.searchParams.get('token')?.trim() ?? '';
  let preview: Preview | null = null;
  if (token) {
    try {
      preview = await siteApi(locale).preview(token);
    } catch (error) {
      // CMS_PREVIEW_INVALID: a wrong or expired link.
      if (!(isHttpError(error) && error.status === 404)) throw error;
    }
  }
  const entry = preview?.post ?? preview?.page;
  if (!preview || !entry)
    return data({ locale, preview: null }, { status: 404, headers: NO_STORE });
  if (entry.locale !== locale)
    throw redirect(`${localePath(entry.locale, '/preview')}${url.search}`, {
      status: 302,
      headers: NO_STORE,
    });
  return data({ locale, preview }, { headers: NO_STORE });
}

/** A form tried in a preview sends what it would once published. */
export const action = (args: Route.ActionArgs) =>
  receiveMessage(args, siteApi(splitLocale(args.url.pathname).locale, args.request));

export const headers = privateHeaders;

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const { site, siteUrl } = matches[0].loaderData;
  const words = stringsFor(loaderData.locale, site);
  const entry = loaderData.preview?.post ?? loaderData.preview?.page;
  return metaFor({
    site,
    siteUrl,
    locale: loaderData.locale,
    path: localePath(loaderData.locale, '/preview'),
    title: entry ? `${words.preview.title}: ${entry.title}` : words.preview.title,
    noindex: true,
  });
}

export default function PreviewPage({ loaderData }: Route.ComponentProps) {
  const words = useStrings();
  const { locale, preview } = loaderData;
  if (!preview)
    return (
      <section className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center sm:py-28">
        <Icon name="eye" size={40} className="text-brand-muted" />
        <h1 className="mt-4 font-display text-3xl font-bold text-ink">{words.preview.title}</h1>
        <p className="mt-3 text-lg text-muted">{words.preview.invalid}</p>
        <Link
          to={sitePaths.home(locale)}
          className="mt-8 inline-flex min-h-11 items-center rounded-control bg-brand px-5 font-semibold text-surface hover:bg-brand-hover"
        >
          {words.notFound.home}
        </Link>
      </section>
    );
  return (
    <>
      <p
        role="status"
        className="flex items-center justify-center gap-2 border-b border-amber bg-amber-soft px-4 py-3 text-center font-medium text-amber-ink"
      >
        <Icon name="eye" size={18} />
        {words.preview.banner}
      </p>
      {preview.post ? <PostArticle post={preview.post} /> : null}
      {!preview.post && preview.page ? <PageArticle page={preview.page} /> : null}
    </>
  );
}
