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
