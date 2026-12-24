import { sitePathOf } from '@rawasi/cms';
import type { QueryClient } from '@tanstack/react-query';
import { sitePaths } from '@starter/shared';
import { keys } from '@/api/keys';

/** The two kinds of entry with a body: their addresses in the admin, keys, words and permissions. */
export type EntryKind = 'page' | 'post';

export const ENTRY_KINDS = {
  page: {
    base: '/cms/pages',
    key: keys.cms.pages,
    words: 'pages',
    permission: (action: 'view' | 'create' | 'update' | 'delete' | 'publish') =>
      `cms-pages:${action}`,
  },
  post: {
    base: '/cms/posts',
    key: keys.cms.posts,
    words: 'posts',
    permission: (action: 'view' | 'create' | 'update' | 'delete' | 'publish') =>
      `cms-posts:${action}`,
  },
} as const;

/** An entry's address on the site, as links to it are written (in letters, not `%D9%85`). */
export const pathOf = (kind: EntryKind, e: { locale: 'ar' | 'en'; slug: string }) =>
  sitePathOf(sitePaths[kind](e.locale, e.slug)) ?? '/';

/** What shows an entry elsewhere, asked again once it changed: its list, where links lead. */
export function refreshEntries(client: QueryClient, kind: EntryKind) {
  for (const queryKey of [ENTRY_KINDS[kind].key, keys.cms.links])
    void client.invalidateQueries({ queryKey });
}
