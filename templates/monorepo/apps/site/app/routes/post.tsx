import { sitePaths, splitLocale } from '@starter/shared';
import type { Route } from './+types/post';
import { PostArticle } from '../components/Article';
import { siteApi } from '../lib/api.server';
import { pageHeaders } from '../lib/cache';
import { entryLanguages, otherLocale } from '../lib/languages';
import { missing } from '../lib/not-found.server';
import { metaFor } from '../lib/seo';

/** A post by its slug; an old slug answers 301 to the new one, an unknown one 404. */
export async function loader({ request, params }: Route.LoaderArgs) {
  const { locale } = splitLocale(new URL(request.url).pathname);
  const client = siteApi(locale);
  try {
    const post = await client.post(params.slug, { locale });
    return {
      post,
      languages: entryLanguages('post', post),
      switchTo: sitePaths.blog(otherLocale(locale)),
    };
  } catch (error) {
    throw await missing(error, { client, request, locale, kind: 'post' });
  }
}

export const headers = pageHeaders;

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const { site, siteUrl } = matches[0].loaderData;
  const { post } = loaderData;
  return metaFor({
    site,
    siteUrl,
    locale: post.locale,
    path: sitePaths.post(post.locale, post.slug),
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.summary || post.excerpt,
    image: post.cover,
    type: 'article',
    publishedAt: post.publishedAt,
    modifiedAt: post.updatedAt,
    languages: loaderData.languages,
    noindex: post.noindex,
    kind: 'post',
    author: post.author?.name,
    blocks: post.blocks,
  });
}

export default function Post({ loaderData }: Route.ComponentProps) {
  return <PostArticle post={loaderData.post} />;
}
