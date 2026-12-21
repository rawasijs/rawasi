import { splitLocale } from '@starter/shared';
import type { Route } from './+types/studio';
import { PageArticle } from '../components/Article';
import { useStudio } from '../components/useStudio';
import { siteApi } from '../lib/api.server';
import { CACHE } from '../lib/cache';
import { env } from '../lib/env.server';
import { useStrings } from '../lib/i18n';

/** Marks the route: the root gives it the studio (`StudioProvider`). */
export const handle = { studio: true };

/** With a few posts: the page being built may come to show the latest at any moment. */
export async function loader({ request }: Route.LoaderArgs) {
  const { locale } = splitLocale(new URL(request.url).pathname);
  const posts = await siteApi(locale).posts({ locale, limit: 6 });
  return { admin: env.APP_URL, posts: posts.data };
}

/** Shown in a frame of the admin's only, never kept nor indexed. */
export const headers: Route.HeadersFunction = ({ loaderHeaders }) => ({
  ...Object.fromEntries(loaderHeaders),
  'Cache-Control': CACHE.none,
  'Content-Security-Policy': `frame-ancestors ${env.APP_URL}`,
});

export const meta: Route.MetaFunction = () => [{ name: 'robots', content: 'noindex, nofollow' }];

/** The page being changed in the admin, as visitors will see it. */
export default function Studio({ loaderData }: Route.ComponentProps) {
  const words = useStrings().preview;
  const draft = useStudio()?.draft;
  if (!draft) return <p className="px-4 py-24 text-center text-muted">{words.studio}</p>;
  return <PageArticle page={{ ...draft, cover: null }} posts={loaderData.posts} />;
}
