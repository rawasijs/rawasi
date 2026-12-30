import type { Block, CmsPage, CmsPost, MediaRef } from '@starter/api-types';
import type { SITE_LOCALES } from '@starter/shared';
import type { EntryKind } from './kinds';

type Entry = CmsPage | CmsPost;
type Locale = (typeof SITE_LOCALES)[number];

/** What the editor holds while it is being changed. */
export interface Draft {
  locale: Locale;
  title: string;
  slug: string;
  /** The address a page is under; empty: none. */
  folder: string;
  summary: string;
  blocks: Block[];
  seoTitle: string;
  seoDescription: string;
  /** Out of search engines. */
  noindex: boolean;
  cover: MediaRef | null;
  translationOf: { id: string; title: string } | null;
  category: { id: string; name: string } | null;
  tags: string[];
  featured: boolean;
  /** What surrounds a page: the site's header and footer, its logo alone, or nothing. */
  frame: CmsPage['frame'];
}

export const EMPTY: Draft = {
  locale: 'ar',
  title: '',
  slug: '',
  folder: '',
  summary: '',
  blocks: [],
  seoTitle: '',
  seoDescription: '',
  noindex: false,
  cover: null,
  translationOf: null,
  category: null,
  tags: [],
  featured: false,
  frame: 'site',
};

export function draftOf(e: Entry): Draft {
  return {
    locale: e.locale,
    title: e.title,
    slug: e.slug,
    folder: ('folder' in e && e.folder) || '',
    summary: e.summary ?? '',
    blocks: e.blocks,
    seoTitle: e.seoTitle ?? '',
    seoDescription: e.seoDescription ?? '',
    noindex: e.noindex,
    cover: e.cover,
    translationOf: e.translationOf
      ? { id: e.translationOf.id, title: e.translationOf.title }
      : null,
    category: 'category' in e && e.category ? { id: e.category.id, name: e.category.name } : null,
    tags: 'tags' in e ? e.tags : [],
    featured: 'featured' in e ? e.featured : false,
    frame: 'frame' in e ? e.frame : 'site',
  };
}

/** The body the API takes: a page's fields, and a post's own when it is one. */
export function bodyOf(kind: EntryKind, d: Draft) {
  const entry = {
    title: d.title.trim(),
    ...(d.slug.trim() ? { slug: d.slug.trim() } : {}),
    summary: d.summary.trim() || null,
    blocks: d.blocks,
    seoTitle: d.seoTitle.trim() || null,
    seoDescription: d.seoDescription.trim() || null,
    noindex: d.noindex,
    coverId: d.cover?.id ?? null,
    translationOfId: d.translationOf?.id ?? null,
  };
  return kind === 'page'
    ? { ...entry, folder: d.folder.trim() || null, frame: d.frame }
    : { ...entry, categoryId: d.category?.id ?? null, tags: d.tags, featured: d.featured };
}
