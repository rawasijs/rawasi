import { sitePaths, splitLocale } from '@starter/shared';
import type { Route } from './+types/blog';
import { CategoryChips } from '../components/CategoryChips';
import { PageTitle } from '../components/PageTitle';
import { Pagination } from '../components/Pagination';
import { PostGrid } from '../components/PostCard';
import { siteApi } from '../lib/api.server';
import { pageHeaders } from '../lib/cache';
import { t, useStrings, stringsFor } from '../lib/i18n';
import { everyLanguage, otherLocale } from '../lib/languages';
import { notFound, notFoundResponse } from '../lib/not-found.server';
import { metaFor } from '../lib/seo';
import { pageNumber, POSTS_PER_PAGE } from '../lib/site';

/** The blog (`/blog`), a category's posts (`/blog/category/:slug`) or a tag's (`/blog/tag/:tag`). */
export async function loader({ request, params }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const { locale } = splitLocale(url.pathname);
  const page = pageNumber(url.searchParams.get('page'));
  if (page === null) throw notFoundResponse();
  const client = siteApi(locale);
  const [posts, categories] = await Promise.all([
    client.posts({
      locale,
      page,
      limit: POSTS_PER_PAGE,
      ...(params.slug ? { category: params.slug } : {}),
      ...(params.tag ? { tag: params.tag } : {}),
    }),
    client.categories({ locale }),
  ]);
  const category = params.slug ? categories.find((c) => c.slug === params.slug) : undefined;
  // An unknown category, a tag no post has, a page past the last: the admin's redirects, or 404.
  if ((params.slug && !category) || (params.tag && posts.meta.total === 0))
    throw await notFound(client, request);
  if (page > 1 && posts.data.length === 0) throw notFoundResponse();
  const base = category
    ? sitePaths.category(locale, category.slug)
    : params.tag
      ? sitePaths.tag(locale, params.tag)
      : sitePaths.blog(locale);
  return {
    locale,
    posts,
    categories,
    category: category ?? null,
    tag: params.tag ?? null,
    base,
    // The blog's first page is the same in both languages; a category or a tag is one language's.
    languages: !category && !params.tag && page === 1 ? everyLanguage(sitePaths.blog) : [],
    switchTo: sitePaths.blog(otherLocale(locale)),
  };
}

export const headers = pageHeaders;

/** A page of a list: `/blog?page=2`, `/blog/category/news?page=2`. */
const pagePath = (base: string, page: number) => (page > 1 ? `${base}?page=${page}` : base);

function titleOf(data: Route.ComponentProps['loaderData']) {
  const words = stringsFor(data.locale);
  if (data.category) return data.category.name;
  if (data.tag) return t(words.blog.tag, { tag: data.tag });
  return words.blog.title;
}

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const { site, siteUrl } = matches[0].loaderData;
  const words = stringsFor(loaderData.locale);
  return metaFor({
    site,
    siteUrl,
    locale: loaderData.locale,
    path: pagePath(loaderData.base, loaderData.posts.meta.page),
    title: titleOf(loaderData),
    description: loaderData.category?.description || words.blog.subtitle,
    languages: loaderData.languages,
  });
}

export default function Blog({ loaderData }: Route.ComponentProps) {
  const words = useStrings();
  const { posts, categories, category, tag, base } = loaderData;
  return (
    <>
      <PageTitle
        title={titleOf(loaderData)}
        subtitle={category ? category.description : tag ? null : words.blog.subtitle}
      >
        <CategoryChips
          categories={categories}
          active={tag ? undefined : (category?.slug ?? null)}
        />
      </PageTitle>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        {posts.data.length > 0 ? (
          <PostGrid posts={posts.data} level={2} />
        ) : (
          <p className="rounded-[14px] border border-dashed border-line-strong bg-surface p-10 text-center text-muted">
            {words.blog.empty}
          </p>
        )}
        <Pagination
          page={posts.meta.page}
          totalPages={posts.meta.totalPages}
          hrefFor={(page) => pagePath(base, page)}
          label={words.blog.pagination}
          previous={words.blog.newer}
          next={words.blog.older}
        />
      </div>
    </>
  );
}
