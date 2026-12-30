import { sitePaths, splitLocale } from '@starter/shared';
import type { Route } from './+types/page';
import { PageArticle } from '../components/Article';
import { siteApi } from '../lib/api.server';
import { pageHeaders } from '../lib/cache';
import { entryLanguages, otherLocale } from '../lib/languages';
import { receiveMessage } from '../lib/message.server';
import { missing, movedTo, samePath } from '../lib/not-found.server';
import { postsFor } from '../lib/posts.server';
import { metaFor } from '../lib/seo';

/**
 * A page of the CMS at its own address (`/<slug>`, `/<folder>/<slug>`). Asked for at another (an old
 * slug, a folder it left, the home page's own) it answers 301; an unknown address 404.
 */
export async function loader({ request, url, params }: Route.LoaderArgs) {
  const { locale } = splitLocale(url.pathname);
  const client = siteApi(locale);
  try {
    const page = await client.page(params.slug, { locale });
    if (!samePath(page.path, url.pathname)) return await movedTo(client, url, page.path);
    return {
      page,
      posts: await postsFor(page.blocks, client, locale),
      languages: entryLanguages(page),
      switchTo: sitePaths.home(otherLocale(locale)),
    };
  } catch (error) {
    throw await missing(error, { client, request, url });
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
    path: page.path,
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
