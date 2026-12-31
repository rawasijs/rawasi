import { HttpStatus } from '@nestjs/common';
import {
  blocksToText,
  excerptOf,
  isSlug,
  linksOf,
  picksOf,
  readingMinutes,
  sectionItems,
  safeHref,
  sitePathsOf,
  slugify,
  validateBlocks,
  validateMenu,
  type Block,
  type BlockErrorCode,
  type MenuError,
  type MenuItem,
  type SectionData,
  type SectionField,
} from '@rawasi/cms';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { RESERVED_PAGE_SLUGS } from './cms.constants';
import { pathIn, placeOf } from './site-pages';
import { SECTIONS } from './sections';

/** Pages and posts: the two kinds of entry with a body, an address and a history. */
export type ContentKind = 'page' | 'post';

const BLOCK_MESSAGES: Record<BlockErrorCode, string> = {
  BLOCKS_INVALID: 'The body must be a list of blocks',
  BLOCKS_TOO_MANY: 'The body has too many blocks',
  BLOCK_TYPE_UNKNOWN: 'Unknown block type',
  BLOCK_TEXT_REQUIRED: 'This text is required',
  BLOCK_TEXT_TOO_LONG: 'This text is too long',
  BLOCK_LEVEL_INVALID: 'A heading is level 2, 3 or 4',
  BLOCK_STYLE_INVALID: 'A list has bullets or numbers',
  BLOCK_ITEMS_REQUIRED: 'Add at least one item',
  BLOCK_ITEMS_TOO_MANY: 'Too many items',
  BLOCK_LINK_INVALID: 'A link is a path on the site or an https:// address',
  BLOCK_VIDEO_INVALID: 'Only YouTube and Vimeo videos can be embedded',
  BLOCK_MEDIA_INVALID: 'Choose a file from the media library',
  BLOCK_DATE_INVALID: 'Not a date, or it ends before it starts',
  BLOCK_PICK_INVALID: 'Choose one from the list',
};

const MENU_MESSAGES: Record<MenuError['code'], string> = {
  MENU_INVALID: 'A menu is a list of links',
  MENU_TOO_MANY: 'The menu has too many links',
  MENU_TOO_DEEP: 'A menu has two levels at most',
  MENU_LABEL_REQUIRED: 'A link needs a label',
  MENU_LABEL_TOO_LONG: 'This label is too long',
  MENU_LINK_INVALID: 'A link is a path on the site or an https:// address',
};

/** A body as stored: checked block by block, each problem a coded error with its field. */
export function checkBlocks(input: unknown): Block[] {
  const { blocks, errors } = validateBlocks(input ?? [], SECTIONS);
  if (errors.length > 0)
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      errors.map((e) => ({
        code: ERROR_CODES.CMS_BLOCK_INVALID,
        field: e.path ? `blocks.${e.path}` : 'blocks',
        message: BLOCK_MESSAGES[e.code],
        meta: { reason: e.code },
      })),
    );
  return blocks;
}

/** A menu as stored: two levels, labels and links checked. */
export function checkMenu(input: unknown): MenuItem[] {
  const { items, errors } = validateMenu(input);
  if (errors.length > 0)
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      errors.map((e) => ({
        code: ERROR_CODES.CMS_MENU_INVALID,
        field: e.path ? `items.${e.path}` : 'items',
        message: MENU_MESSAGES[e.code],
        meta: { reason: e.code },
      })),
    );
  return items;
}

/** The slug given, or one made from the title; refused when it is not a slug or is the site's. */
export function slugOf(given: string | undefined, title: string, kind: ContentKind): string {
  const slug = given ?? slugify(title);
  if (!isSlug(slug))
    throw AppError.of(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.CMS_SLUG_INVALID,
      given ? 'Use lower-case letters, digits and hyphens' : 'Give it a slug',
      { field: 'slug', meta: { reason: given ? 'format' : 'empty' } },
    );
  if (kind === 'page' && RESERVED_PAGE_SLUGS.includes(slug))
    throw AppError.of(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.CMS_SLUG_INVALID,
      'The site uses this address for itself',
      { field: 'slug', meta: { reason: 'reserved' } },
    );
  return slug;
}

/**
 * The address a page is under (`services`: `/services/<slug>`), a slug and never one of the site's
 * own; empty: none.
 */
export function folderOf(given: string | null | undefined): string | null {
  if (!given) return null;
  const reason = !isSlug(given)
    ? 'format'
    : RESERVED_PAGE_SLUGS.includes(given)
      ? 'reserved'
      : null;
  if (reason)
    throw AppError.of(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.CMS_SLUG_INVALID,
      reason === 'format'
        ? 'Use lower-case letters, digits and hyphens'
        : 'The site uses this address for itself',
      { field: 'folder', meta: { reason } },
    );
  return given;
}

export const slugTaken = () =>
  AppError.conflict(
    ERROR_CODES.CMS_SLUG_TAKEN,
    'Another entry in this language has this slug',
    'slug',
  );

export const editConflict = (version: number) =>
  AppError.of(
    HttpStatus.CONFLICT,
    ERROR_CODES.CMS_EDIT_CONFLICT,
    'Someone saved it after you opened it: open it again',
    { meta: { version } },
  );

export const translationInvalid = (reason: string) =>
  AppError.of(
    HttpStatus.BAD_REQUEST,
    ERROR_CODES.CMS_TRANSLATION_INVALID,
    'It cannot be a translation of this entry',
    { field: 'translationOfId', meta: { reason } },
  );

/** A link as the site may follow it, or a 400 on its field. */
export function soundLink(value: string, field: string): string {
  const href = safeHref(value);
  if (href) return href;
  throw AppError.of(
    HttpStatus.BAD_REQUEST,
    ERROR_CODES.VALIDATION_ERROR,
    'A link is a path on the site or an https:// address',
    { field },
  );
}

/** A reference to a record that does not exist: a 400 on its field. */
export const missing = (field: string, what: string) =>
  AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, `${what} not found`, { field });

/** Something the site still shows: what does, so people know where to take it out first. */
export const inUse = (message: string, uses: readonly { kind: string; title: string | null }[]) =>
  AppError.of(HttpStatus.CONFLICT, ERROR_CODES.CMS_IN_USE, message, { meta: { uses } });

/** The links a body has, wherever they are: its buttons, its texts, its sections. */
export const hrefsOf = (blocks: readonly Block[]): string[] =>
  linksOf(blocks, SECTIONS).map((link) => link.href);

/** A record a body names, as it is kept beside it (`uses`): its list, and its id. */
export const useOf = (from: string, id: string) => `${from}:${id}`;

/** The same data without the records that are gone: their fields name none. */
export function withoutPicks(
  data: SectionData,
  fields: readonly SectionField[],
  isGone: (from: string, id: unknown) => boolean,
): SectionData {
  const out = { ...data };
  for (const f of fields) {
    if (f.kind === 'pick' && isGone(f.from ?? f.name, data[f.name])) out[f.name] = '';
    if (f.kind === 'items' && Array.isArray(data[f.name]))
      out[f.name] = sectionItems(data, f.name).map((d) => withoutPicks(d, f.fields ?? [], isGone));
  }
  return out;
}

/**
 * A body without its sections shown between dates: what is kept beside it is made when it is
 * saved, so their words would be found before their day, and after it.
 */
const undated = (blocks: readonly Block[]) =>
  blocks.filter((b) => b.type !== 'section' || !(b.style.from || b.style.to));

/**
 * What is kept beside a body so lists and search never read it: summary, search text, minutes, the
 * pages of the site it leads to, and the records it names.
 */
export function derivedOf(
  title: string,
  summary: string | null | undefined,
  blocks: readonly Block[],
  extra: readonly string[] = [],
) {
  return {
    excerpt: summary?.trim() || excerptOf(undated(blocks), 200, SECTIONS),
    searchText: searchKey(
      [title, summary ?? '', ...extra, blocksToText(undated(blocks), SECTIONS)]
        .filter(Boolean)
        .join(' '),
    ),
    readingMinutes: readingMinutes(blocks, undefined, SECTIONS),
    links: linksIn(sitePathsOf(hrefsOf(blocks))),
    uses: [...new Set(picksOf(blocks, SECTIONS).map((p) => useOf(p.from, p.id)))],
  };
}

/** What a search box sends, matched the way `searchText` was stored (@rawasi/shared's). */
export { searchKey };

/**
 * A post's tags: trimmed, inner spaces collapsed, Latin letters lower-cased, each once. The DTO
 * caps how many and how long.
 */
export function cleanTags(tags: readonly string[] | undefined): string[] {
  const out = (tags ?? []).map((t) => t.trim().replace(/\s+/g, ' ').toLowerCase()).filter(Boolean);
  return [...new Set(out)];
}

/**
 * Where an entry is on the site (apps/site's routes): Arabic at the root, English under `/en`;
 * pages at `/<slug>`, or `/<folder>/<slug>` for one in a folder; posts at `/blog/<slug>`, categories
 * at `/blog/category/<slug>`. The one place an entry's address is made: the apps show the `path` the
 * API gives with it.
 */
export function sitePath(
  kind: ContentKind | 'category',
  locale: string,
  slug: string,
  folder?: string | null,
) {
  const prefix = locale === 'ar' ? '' : `/${locale}`;
  const s = encodeURIComponent(slug);
  if (kind === 'page') return `${prefix}/${folder ? `${encodeURIComponent(folder)}/` : ''}${s}`;
  if (kind === 'post') return `${prefix}/blog/${s}`;
  return `${prefix}/blog/category/${s}`;
}

/** The home page's address: the site's root in its language. */
export const homePath = (locale: string) => pathIn(locale === 'en' ? 'en' : 'ar', '/');

/**
 * What is kept of the pages a body leads to: each path, and for one in a folder the page itself too
 * (`pageLink`), since the page may leave that folder and the link still opens it.
 */
export const linksIn = (paths: readonly string[]): string[] =>
  paths.flatMap((path) => {
    const place = placeOf(path);
    return place.kind === 'page' && place.folder
      ? [path, pageLink(place.locale, place.slug)]
      : [path];
  });
export const pageLink = (locale: string, slug: string) => `page:${locale}/${slug}`;

/** Content written in JSON columns, read back. */
export const blocksOf = (value: Prisma.JsonValue): Block[] =>
  Array.isArray(value) ? (value as unknown as Block[]) : [];
/** What is stored as an object, or an empty one: settings are read a key at a time. */
export const recordOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export const asJson = (value: unknown) => value as Prisma.InputJsonValue;
