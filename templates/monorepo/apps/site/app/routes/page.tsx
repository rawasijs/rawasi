import { redirect } from 'react-router';
import { sitePaths, splitLocale } from '@starter/shared';
import type { Route } from './+types/page';
import { PageArticle } from '../components/Article';
import { siteApi } from '../lib/api.server';
import { pageHeaders } from '../lib/cache';
import { entryLanguages, otherLocale } from '../lib/languages';
import { receiveMessage } from '../lib/message.server';
import { missing } from '../lib/not-found.server';
import { postsFor } from '../lib/posts.server';
import { metaFor } from '../lib/seo';

/**
 * A page of the CMS at `/<slug>`; the home page's own address, and an old slug, answer 301; an
 * unknown address 404.
 */
export async function loader({ request, url, params }: Route.LoaderArgs) {
  const { locale } = splitLocale(url.pathname);
  const client = siteApi(locale);
  try {
    const page = await client.page(params.slug, { locale });
    // The home page's own address is the site's root: one address for one page.
    if (page.isHome) return redirect(sitePaths.home(locale), 301);
    return {
      page,
      posts: await postsFor(page.blocks, client, locale),
      languages: entryLanguages('page', page),
      switchTo: sitePaths.home(otherLocale(locale)),
    };
  } catch (error) {
    throw await missing(error, { client, request, url, locale, kind: 'page' });
  }
}

/** What a form on the page sends. */
export const action = (args: Route.ActionArgs) =>
  receiveMessage(args, siteApi(splitLocale(args.url.pathname).locale, args.request));

export const headers = pageHeaders;

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const { site, siteUrl } = matches[0].loaderData;
  const { page } = loaderData;
  return metaFor({
    site,
    siteUrl,
    locale: page.locale,
    path: sitePaths.page(page.locale, page.slug),
    title: page.seoTitle || page.title,
    description: page.seoDescription || page.summary || page.excerpt,
    image: page.cover,
    languages: loaderData.languages,
    noindex: page.noindex,
    kind: 'page',
    blocks: page.blocks,
  });
}

export default function Page({ loaderData }: Route.ComponentProps) {
  return <PageArticle page={loaderData.page} posts={loaderData.posts} />;
}
