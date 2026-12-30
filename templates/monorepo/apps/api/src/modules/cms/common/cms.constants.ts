import { DOCUMENT_TYPES, IMAGE_TYPES, SVG_TYPE } from '@rawasi/server';
import { SUPPORTED_LOCALES } from '@rawasi/shared';

/** The languages content is written in; Arabic first (translations point at the Arabic entry). */
export const CMS_LOCALES = SUPPORTED_LOCALES;

/** The site's menus, one per language each. */
export const MENU_KEYS = ['header', 'footer'] as const;
export type MenuKey = (typeof MENU_KEYS)[number];

/**
 * Pages live at `/<slug>`: these addresses are the site's own (apps/site's routes), and the app's
 * where it shares the site's domain (`/admin`).
 */
export const RESERVED_PAGE_SLUGS: readonly string[] = [
  'admin',
  'ar',
  'en',
  'api',
  'assets',
  'blog',
  // The site's own contacts as addresses (`SITE_CONTACTS`).
  'call',
  'contact',
  'email',
  'feed',
  'preview',
  'search',
  'studio',
  'visit',
  'whatsapp',
];

/** The films a section plays: what every browser plays, muted and without a player. */
export const FILM_TYPES: readonly string[] = ['video/mp4', 'video/webm'];
/** What the media library takes by its bytes: images, films and PDFs (an SVG, as `cleanSvg` writes it). */
export const MEDIA_TYPES: readonly string[] = [...DOCUMENT_TYPES, ...FILM_TYPES];
export const isFilm = (mime: string) => FILM_TYPES.includes(mime);
export const isImage = (mime: string) =>
  mime === SVG_TYPE || (IMAGE_TYPES as readonly string[]).includes(mime);

/** What of the site stands around a page: all of it, a bar and the rights line, or nothing. */
export const PAGE_FRAMES = ['site', 'minimal', 'none'] as const;
export type PageFrame = (typeof PAGE_FRAMES)[number];

/** Revisions kept per page or post: older ones go. */
export const REVISIONS_KEPT = 30;

/** How long a preview link works. */
export const PREVIEW_MINUTES = 60;

/** A post's tags: how many, how long each. */
export const TAGS_MAX = 20;
export const TAG_MAX_LENGTH = 40;

/** Posts a home page shows, and related posts under a post. */
export const HOME_POSTS = 6;
export const RELATED_POSTS = 3;
/** Posts in the RSS feed; entries in the sitemap. */
export const FEED_POSTS = 20;
export const SITEMAP_MAX = 5000;
/** Pages listed by name at once (`GET /site/pages`). */
export const PAGES_MAX = 500;
