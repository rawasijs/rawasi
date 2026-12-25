import { splitLocale, sitePaths } from '@starter/shared';
import { useId } from 'react';
import { Link } from 'react-router';
import type { Route } from './+types/home';
import { PageArticle } from '../components/Article';
import { Blocks } from '../components/Blocks';
import { Icon } from '../components/Icon';
import { PostGrid } from '../components/PostCard';
import { hasSections } from '../components/sections/kinds';
import { siteApi } from '../lib/api.server';
import { pageHeaders } from '../lib/cache';
import { useStrings } from '../lib/i18n';
import { everyLanguage } from '../lib/languages';
import { receiveMessage } from '../lib/message.server';
import { metaFor } from '../lib/seo';
import { COLUMN, NARROW } from '../lib/ui';

export async function loader({ url }: Route.LoaderArgs) {
  const { locale } = splitLocale(url.pathname);
  const home = await siteApi(locale).home({ locale });
  return { locale, home, languages: everyLanguage(sitePaths.home) };
}

/** What a form on the page sends. */
export const action = (args: Route.ActionArgs) =>
  receiveMessage(args, siteApi(splitLocale(args.url.pathname).locale, args.request));

export const headers = pageHeaders;

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const { site, siteUrl } = matches[0].loaderData;
  const page = loaderData.home.page;
  return metaFor({
    site,
    siteUrl,
    locale: loaderData.locale,
    path: sitePaths.home(loaderData.locale),
    title: page?.seoTitle || site.name,
    description: page?.seoDescription || page?.summary || page?.excerpt,
    image: page?.cover,
    languages: loaderData.languages,
    noindex: page?.noindex,
    kind: 'home',
    blocks: page?.blocks,
  });
}

/**
 * The home page: the page set for it in the CMS (built from sections, or its title and summary as
 * the hero, then its blocks), or the site's name, line and description; then featured and latest posts.
 */
export default function Home({ loaderData, matches }: Route.ComponentProps) {
  const built = loaderData.home.page;
  if (built && hasSections(built.blocks))
    return (
      <PageArticle page={built} posts={[...loaderData.home.featured, ...loaderData.home.latest]} />
    );
  return <PlainHome loaderData={loaderData} matches={matches} />;
}

function PlainHome({ loaderData, matches }: Pick<Route.ComponentProps, 'loaderData' | 'matches'>) {
  const words = useStrings();
  const featured = useId();
  const latest = useId();
  const { site } = matches[0].loaderData;
  const { locale, home } = loaderData;
  const title = home.page?.title ?? site.name;
  const lead = home.page ? home.page.summary : site.tagline;
  const more = home.page ? null : site.description;
  return (
    <>
      <section className="border-b border-line bg-brand-wash">
        <div className={`${COLUMN} py-16 sm:py-24`}>
          <h1 className="max-w-3xl font-display text-4xl leading-tight font-bold text-ink sm:text-5xl">
            {title}
          </h1>
          {lead && <p className="mt-5 max-w-2xl text-xl text-ink-2">{lead}</p>}
          {more && <p className="mt-4 max-w-2xl text-lg text-muted">{more}</p>}
        </div>
      </section>
      {home.page && home.page.blocks.length > 0 && (
        <div className={`${NARROW} py-12`}>
          <Blocks blocks={home.page.blocks} media={home.page.media} />
        </div>
      )}
      {home.featured.length > 0 && (
        <section aria-labelledby={featured} className={`${COLUMN} pt-12`}>
          <h2
            id={featured}
            className="mb-6 flex items-center gap-2 font-display text-2xl font-bold text-ink"
          >
            <Icon name="star" className="text-brand" />
            {words.home.featured}
          </h2>
          <PostGrid posts={home.featured} />
        </section>
      )}
      {home.latest.length > 0 && (
        <section aria-labelledby={latest} className={`${COLUMN} py-12`}>
          <h2 id={latest} className="mb-6 font-display text-2xl font-bold text-ink">
            {words.home.latest}
          </h2>
          <PostGrid posts={home.latest} />
          <p className="mt-8">
            <Link
              to={sitePaths.blog(locale)}
              className="inline-flex min-h-11 items-center gap-2 rounded-control border border-brand bg-surface px-5 font-semibold text-brand hover:bg-brand-wash"
            >
              {words.home.allPosts}
              <Icon name="forward" size={18} directional />
            </Link>
          </p>
        </section>
      )}
    </>
  );
}
