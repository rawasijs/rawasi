import type { Locale } from '@rawasi/shared';

export const SITE_KNOWLEDGE_REPOSITORY = Symbol('SITE_KNOWLEDGE_REPOSITORY');

export type Source = 'pages' | 'posts';

/** Something published, with what it is searched by. */
export interface PublishedRow {
  source: Source;
  id: string;
  slug: string;
  /** The folder a page is in (`/services/<slug>`). */
  folder: string | null;
  isHome: boolean;
  title: string;
  excerpt: string;
  searchText: string;
}

export interface PublishedAt {
  locale: Locale;
  now: Date;
}

/** What the site shows everyone: live, and not kept out of search engines. */
export interface ISiteKnowledgeRepository {
  /** The newest whose text holds any of the words (all of them when there is none). */
  find(
    source: Source,
    q: PublishedAt & { words: readonly string[]; take: number },
  ): Promise<PublishedRow[]>;
  one(
    source: Source,
    by: { id: string } | { slug: string },
    q: PublishedAt,
  ): Promise<PublishedRow | null>;
}
