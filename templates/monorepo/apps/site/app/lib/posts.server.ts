import type { Block, PostCard } from '@starter/api-types';
import type { Locale } from '@rawasi/shared';
import type { SiteApi } from './api.server';

/** Posts a `posts` section shows. */
const SHOWN = 6;

/** The latest posts, asked for only when a section of the body shows them. */
export async function postsFor(
  blocks: readonly Block[],
  client: SiteApi,
  locale: Locale,
): Promise<PostCard[]> {
  const wanted = blocks.some((b) => b.type === 'section' && b.section === 'posts');
  return wanted ? (await client.posts({ locale, limit: SHOWN })).data : [];
}
