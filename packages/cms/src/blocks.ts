import { inlineToHtml, inlineToText, isExternalHref, safeHref } from './inline';
import {
  CORE_SECTIONS,
  isSectionLive,
  mediaPointsOf,
  pickFieldsOf,
  readSection,
  sectionWords,
  type SectionBlock,
  type SectionCatalog,
  type SectionPick,
} from './sections';
import { slugify } from './slug';
import { collapseWhitespace, escapeHtml, truncateText } from './text';

/**
 * A page's or a post's body: a list of blocks, each a plain object the editor fills and the site
 * draws. Text in `paragraph`, `list`, `quote` and `faq` may carry inline formatting
 * (`**bold**`, `*italic*`, `[a link](/about)`); never HTML.
 */
export type Block =
  | { type: 'heading'; level: 2 | 3 | 4; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; style: 'bullet' | 'number'; items: string[] }
  | { type: 'quote'; text: string; cite?: string }
  | { type: 'image'; mediaId: string; alt?: string; caption?: string }
  | { type: 'video'; url: string; caption?: string }
  | { type: 'button'; label: string; href: string }
  | { type: 'divider' }
  | { type: 'faq'; items: { question: string; answer: string }[] }
  // A full-width part of the page (`sections.ts`).
  | SectionBlock;

export type BlockType = Block['type'];

export const BLOCK_TYPES = [
  'heading',
  'paragraph',
  'list',
  'quote',
  'image',
  'video',
  'button',
  'divider',
  'faq',
  'section',
] as const satisfies readonly BlockType[];

/** How much one body may hold. */
export const BLOCK_LIMITS = {
  /** Blocks in one body. */
  blocks: 500,
  /** A paragraph, a quote, an answer. */
  text: 20_000,
  /** A heading, a caption, a button's label, a question, alt text. */
  short: 300,
  /** Items in a list or questions in a FAQ. */
  items: 100,
} as const;

/** What is wrong with a block, and where (`3.text`, `5.items.2.answer`). */
export interface BlockError {
  path: string;
  code: BlockErrorCode;
}

export type BlockErrorCode =
  | 'BLOCKS_INVALID'
  | 'BLOCKS_TOO_MANY'
  | 'BLOCK_TYPE_UNKNOWN'
  | 'BLOCK_TEXT_REQUIRED'
  | 'BLOCK_TEXT_TOO_LONG'
  | 'BLOCK_LEVEL_INVALID'
  | 'BLOCK_STYLE_INVALID'
  | 'BLOCK_ITEMS_REQUIRED'
  | 'BLOCK_ITEMS_TOO_MANY'
  | 'BLOCK_LINK_INVALID'
  | 'BLOCK_VIDEO_INVALID'
  | 'BLOCK_MEDIA_INVALID'
  | 'BLOCK_DATE_INVALID'
  /** A `pick` field that names no record. */
  | 'BLOCK_PICK_INVALID';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads one block's fields, collecting what is wrong with them. */
class Reader {
  constructor(
    private readonly raw: Raw,
    private readonly path: string,
    private readonly errors: BlockError[],
  ) {}

  fail(field: string | null, code: BlockErrorCode): void {
    this.errors.push({ path: field === null ? this.path : `${this.path}.${field}`, code });
  }

  /** Trimmed text; required unless `optional`, and no longer than `max`. */
  text(field: string, max: number, optional = false): string | undefined {
    const value = this.raw[field];
    const text = typeof value === 'string' ? value.trim() : '';
    if (value !== undefined && value !== null && typeof value !== 'string') {
      this.fail(field, 'BLOCK_TEXT_REQUIRED');
      return undefined;
    }
    if (!text) {
      if (!optional) this.fail(field, 'BLOCK_TEXT_REQUIRED');
      return undefined;
    }
    if (text.length > max) this.fail(field, 'BLOCK_TEXT_TOO_LONG');
    return text;
  }

  list(field: string): unknown[] {
    const value = this.raw[field];
    if (!Array.isArray(value) || value.length === 0) {
      this.fail(field, 'BLOCK_ITEMS_REQUIRED');
      return [];
    }
    if (value.length > BLOCK_LIMITS.items) this.fail(field, 'BLOCK_ITEMS_TOO_MANY');
    return value.slice(0, BLOCK_LIMITS.items);
  }

  child(raw: Raw, field: string): Reader {
    return new Reader(raw, `${this.path}.${field}`, this.errors);
  }
}

const optional = <K extends string, V>(key: K, value: V | undefined) =>
  (value === undefined ? {} : { [key]: value }) as Partial<Record<K, V>>;

function readBlock(
  raw: unknown,
  path: string,
  errors: BlockError[],
  catalog: SectionCatalog,
): Block | null {
  if (!isRecord(raw) || typeof raw.type !== 'string') {
    errors.push({ path, code: 'BLOCK_TYPE_UNKNOWN' });
    return null;
  }
  const r = new Reader(raw, path, errors);
  switch (raw.type) {
    case 'heading': {
      const level = raw.level ?? 2;
      if (level !== 2 && level !== 3 && level !== 4) r.fail('level', 'BLOCK_LEVEL_INVALID');
      const text = r.text('text', BLOCK_LIMITS.short) ?? '';
      return { type: 'heading', level: level === 3 || level === 4 ? level : 2, text };
    }
    case 'paragraph':
      return { type: 'paragraph', text: r.text('text', BLOCK_LIMITS.text) ?? '' };
    case 'list': {
      const style = raw.style ?? 'bullet';
      if (style !== 'bullet' && style !== 'number') r.fail('style', 'BLOCK_STYLE_INVALID');
      const items = r.list('items').map((item, i) => {
        const text = typeof item === 'string' ? item.trim() : '';
        if (!text) r.fail(`items.${i}`, 'BLOCK_TEXT_REQUIRED');
        else if (text.length > BLOCK_LIMITS.text) r.fail(`items.${i}`, 'BLOCK_TEXT_TOO_LONG');
        return text;
      });
      return { type: 'list', style: style === 'number' ? 'number' : 'bullet', items };
    }
    case 'quote':
      return {
        type: 'quote',
        text: r.text('text', BLOCK_LIMITS.text) ?? '',
        ...optional('cite', r.text('cite', BLOCK_LIMITS.short, true)),
      };
    case 'image': {
      const mediaId = typeof raw.mediaId === 'string' ? raw.mediaId.trim().toLowerCase() : '';
      if (!UUID.test(mediaId)) r.fail('mediaId', 'BLOCK_MEDIA_INVALID');
      return {
        type: 'image',
        mediaId,
        ...optional('alt', r.text('alt', BLOCK_LIMITS.short, true)),
        ...optional('caption', r.text('caption', BLOCK_LIMITS.short, true)),
      };
    }
    case 'video': {
      const url = r.text('url', 2000) ?? '';
      if (url && !videoEmbedUrl(url)) r.fail('url', 'BLOCK_VIDEO_INVALID');
      return {
        type: 'video',
        url,
        ...optional('caption', r.text('caption', BLOCK_LIMITS.short, true)),
      };
    }
    case 'button': {
      const label = r.text('label', BLOCK_LIMITS.short) ?? '';
      const target = r.text('href', 2000) ?? '';
      const href = target ? safeHref(target) : null;
      if (target && !href) r.fail('href', 'BLOCK_LINK_INVALID');
      return { type: 'button', label, href: href ?? target };
    }
    case 'divider':
      return { type: 'divider' };
    case 'faq': {
      const items = r.list('items').map((item, i) => {
        const q = r.child(isRecord(item) ? item : {}, `items.${i}`);
        return {
          question: q.text('question', BLOCK_LIMITS.short) ?? '',
          answer: q.text('answer', BLOCK_LIMITS.text) ?? '',
        };
      });
      return { type: 'faq', items };
    }
    case 'section':
      return readSection(raw, path, errors, catalog);
    default:
      errors.push({ path, code: 'BLOCK_TYPE_UNKNOWN' });
      return null;
  }
}

/**
 * A body as the API receives it, checked block by block: text trimmed, unknown fields dropped,
 * a heading's level and a list's style defaulted. `errors` lists every problem with its path;
 * the blocks are only fit to store when it is empty. Sections are checked against `catalog` (the
 * core ones, or `sectionCatalog(…)` with the project's own).
 */
export function validateBlocks(
  input: unknown,
  catalog: SectionCatalog = CORE_SECTIONS,
): { blocks: Block[]; errors: BlockError[] } {
  if (!Array.isArray(input)) return { blocks: [], errors: [{ path: '', code: 'BLOCKS_INVALID' }] };
  const errors: BlockError[] = [];
  if (input.length > BLOCK_LIMITS.blocks) errors.push({ path: '', code: 'BLOCKS_TOO_MANY' });
  const blocks = input
    .slice(0, BLOCK_LIMITS.blocks)
    .map((raw, i) => readBlock(raw, String(i), errors, catalog))
    .filter((b): b is Block => b !== null);
  return { blocks, errors };
}

/**
 * The player address for a YouTube or Vimeo link (`youtu.be/…`, `youtube.com/watch?v=…`,
 * `/shorts/…`, `vimeo.com/…`), or null for anything else: only these two are embedded.
 */
export function videoEmbedUrl(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www\.|m\.)/, '');
  const parts = u.pathname.split('/').filter(Boolean);
  let id: string | null | undefined = null;
  if (host === 'youtu.be') id = parts[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') id = parts[1];
  } else if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const vid = parts[0] === 'video' ? parts[1] : parts[0];
    return vid && /^\d{1,12}$/.test(vid) ? `https://player.vimeo.com/video/${vid}` : null;
  }
  return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

/** Every media item a body shows (its images, its sections' films), each once, in order. */
export function mediaIdsOf(blocks: readonly Block[]): string[] {
  return [
    ...new Set(
      blocks.flatMap((b) => {
        if (b.type === 'section')
          return [...mediaPointsOf(b.data), ...mediaPointsOf(b.phone ?? {})].map((m) => m.id);
        return b.type === 'image' && b.mediaId ? [b.mediaId] : [];
      }),
    ),
  ];
}

/** Every record a body names (a section's form), a hidden section's too, with where it stands. */
export function picksOf(
  blocks: readonly Block[],
  catalog: SectionCatalog = CORE_SECTIONS,
): SectionPick[] {
  return blocks.flatMap((b, i) =>
    b.type === 'section' ? pickFieldsOf(b.data, catalog[b.section]?.fields ?? [], `${i}.data`) : [],
  );
}

/** The body as visitors see it at `now`: sections hidden, or outside their dates, left out. */
export function liveBlocks(blocks: readonly Block[], now: Date): Block[] {
  return blocks.filter((b) => b.type !== 'section' || isSectionLive(b, now));
}

/** A body's words, a block per paragraph: for search, summaries and reading time. */
export function blocksToText(
  blocks: readonly Block[],
  catalog: SectionCatalog = CORE_SECTIONS,
): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'heading':
          return b.text;
        case 'paragraph':
          return inlineToText(b.text);
        case 'list':
          return b.items.map(inlineToText).join('\n');
        case 'quote':
          return [inlineToText(b.text), b.cite].filter(Boolean).join('\n');
        case 'image':
        case 'video':
          return b.caption ?? '';
        case 'button':
          return b.label;
        case 'divider':
          return '';
        case 'faq':
          return b.items.map((i) => `${i.question}\n${inlineToText(i.answer)}`).join('\n');
        case 'section':
          return b.style.hidden ? '' : sectionWords(b.data, catalog[b.section]?.fields).join('\n');
      }
    })
    .filter(Boolean)
    .join('\n\n');
}

/** A summary from the body's first paragraphs, at most `max` characters, cut at a word. */
export function excerptOf(
  blocks: readonly Block[],
  max = 200,
  catalog: SectionCatalog = CORE_SECTIONS,
): string {
  const text = blocks
    .filter((b) => ['paragraph', 'quote', 'list', 'section'].includes(b.type))
    .map((b) => blocksToText([b], catalog))
    .join(' ');
  return truncateText(text, max);
}

/** Minutes to read (at least 1 when there are words), at `wordsPerMinute`. */
export function readingMinutes(
  blocks: readonly Block[],
  wordsPerMinute = 200,
  catalog: SectionCatalog = CORE_SECTIONS,
): number {
  const words = collapseWhitespace(blocksToText(blocks, catalog)).split(' ').filter(Boolean).length;
  return words === 0 ? 0 : Math.max(1, Math.round(words / wordsPerMinute));
}

/** The headings, with the anchor each gets on the site: a table of contents. */
export function outlineOf(
  blocks: readonly Block[],
): { level: 2 | 3 | 4; text: string; id: string }[] {
  const seen = new Map<string, number>();
  return blocks.flatMap((b) => {
    if (b.type !== 'heading') return [];
    const base = slugify(b.text) || 'section';
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return [{ level: b.level, text: b.text, id: n === 1 ? base : `${base}-${n}` }];
  });
}

/** What an image block needs from the media library to be drawn. */
export interface MediaRef {
  url: string;
  alt?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface BlocksHtmlOptions {
  /** The image behind a block's `mediaId`; an image not found is left out. */
  media?: (id: string) => MediaRef | null | undefined;
  /** The project's section types (default: the core ones). */
  sections?: SectionCatalog;
}

const attr = (name: string, value: string | number | null | undefined) =>
  value === null || value === undefined || value === ''
    ? ''
    : ` ${name}="${escapeHtml(String(value))}"`;

/**
 * A body as HTML for a feed reader or an email: every text escaped, links checked, images from
 * the media library, videos as links (readers drop iframes). The site draws blocks itself.
 */
export function blocksToHtml(blocks: readonly Block[], options: BlocksHtmlOptions = {}): string {
  const ids = outlineOf(blocks);
  let heading = 0;
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'heading': {
          const id = ids[heading++]?.id;
          return `<h${b.level}${attr('id', id)}>${escapeHtml(b.text)}</h${b.level}>`;
        }
        case 'paragraph':
          return `<p>${inlineToHtml(b.text)}</p>`;
        case 'list': {
          const tag = b.style === 'number' ? 'ol' : 'ul';
          return `<${tag}>${b.items.map((i) => `<li>${inlineToHtml(i)}</li>`).join('')}</${tag}>`;
        }
        case 'quote':
          return `<blockquote><p>${inlineToHtml(b.text)}</p>${b.cite ? `<cite>${escapeHtml(b.cite)}</cite>` : ''}</blockquote>`;
        case 'image': {
          const m = options.media?.(b.mediaId);
          if (!m) return '';
          const img = `<img src="${escapeHtml(m.url)}" alt="${escapeHtml(b.alt ?? m.alt ?? '')}"${attr('width', m.width)}${attr('height', m.height)}>`;
          return b.caption
            ? `<figure>${img}<figcaption>${escapeHtml(b.caption)}</figcaption></figure>`
            : `<figure>${img}</figure>`;
        }
        case 'video': {
          const label = escapeHtml(b.caption ?? b.url);
          return `<p><a href="${escapeHtml(b.url)}" rel="noopener noreferrer">${label}</a></p>`;
        }
        case 'button': {
          const rel = isExternalHref(b.href) ? ' rel="noopener noreferrer"' : '';
          return `<p><a href="${escapeHtml(b.href)}"${rel}>${escapeHtml(b.label)}</a></p>`;
        }
        case 'divider':
          return '<hr>';
        case 'faq':
          return b.items
            .map((i) => `<h3>${escapeHtml(i.question)}</h3><p>${inlineToHtml(i.answer)}</p>`)
            .join('');
        case 'section':
          return blocksToText([b], options.sections)
            .split('\n')
            .filter(Boolean)
            .map((line) => `<p>${escapeHtml(line)}</p>`)
            .join('');
      }
    })
    .filter(Boolean)
    .join('\n');
}
