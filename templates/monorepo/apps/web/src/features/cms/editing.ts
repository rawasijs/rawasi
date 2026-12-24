import type { Block, BlockType } from '@starter/api-types';

/** The blocks of a text: everything but a section, which is built from its definition. */
export type PlainBlockType = Exclude<BlockType, 'section'>;

/** A block of each type, empty, as the editor adds it. */
export function newBlock(type: PlainBlockType): Block {
  switch (type) {
    case 'heading':
      return { type, level: 2, text: '' };
    case 'paragraph':
      return { type, text: '' };
    case 'list':
      return { type, style: 'bullet', items: [''] };
    case 'quote':
      return { type, text: '' };
    case 'image':
      return { type, mediaId: '' };
    case 'video':
      return { type, url: '' };
    case 'button':
      return { type, label: '', href: '' };
    case 'divider':
      return { type };
    case 'faq':
      return { type, items: [{ question: '', answer: '' }] };
  }
}

/** The block types in the order the editor offers them. */
export const BLOCK_CHOICES: PlainBlockType[] = [
  'paragraph',
  'heading',
  'image',
  'list',
  'quote',
  'button',
  'video',
  'faq',
  'divider',
];

/** The list with the item at `from` moved one place up (-1) or down (+1); unchanged at an end. */
export function moveItem<T>(list: readonly T[], from: number, by: -1 | 1): T[] {
  const to = from + by;
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

/** The list with the item at `at` replaced. */
export const replaceItem = <T>(list: readonly T[], at: number, item: T): T[] =>
  list.map((x, i) => (i === at ? item : x));

/** The list without the item at `at`. */
export const removeItem = <T>(list: readonly T[], at: number): T[] =>
  list.filter((_, i) => i !== at);

/** A text after a change, and what is selected in it then. */
export interface Typed {
  text: string;
  start: number;
  end: number;
}

/**
 * The text with its selection wrapped in formatting markers (`**…**`, `*…*`, `[…](url)`) and
 * where the selection is afterwards. With nothing selected, the markers go around a word to type.
 */
export function wrapSelection(
  text: string,
  start: number,
  end: number,
  before: string,
  after: string,
): Typed {
  const selected = text.slice(start, end);
  // Spaces stay outside the markers: `** bold **` would not be bold.
  const lead = selected.length - selected.trimStart().length;
  const trail = selected.length - selected.trimEnd().length;
  const s = start + lead;
  const e = Math.max(s, end - trail);
  const wrapped = `${text.slice(0, s)}${before}${text.slice(s, e)}${after}${text.slice(e)}`;
  return { text: wrapped, start: s + before.length, end: e + before.length };
}

/** A link inside a text, `[words](href)`, and where it is in it. */
export interface TextLink {
  start: number;
  end: number;
  words: string;
  href: string;
}

const LINK = /\[([^[\]]*)\]\(([^()\s]*)\)/g;

/** The link the cursor is in, or the selection touches. */
export function linkAt(text: string, start: number, end: number): TextLink | null {
  for (const m of text.matchAll(LINK)) {
    const from = m.index;
    const to = from + m[0].length;
    if (start <= to && end >= from && !(start === end && (start === from || start === to)))
      return { start: from, end: to, words: m[1]!, href: m[2]! };
  }
  return null;
}

/**
 * The text with a link where the person asked for it: the one there leads to the new address, the
 * selected words become a link, and with none selected the link takes the name of what it opens.
 */
export function withLink(
  text: string,
  at: { start: number; end: number; now: TextLink | null },
  { href, title }: { href: string; title: string | null },
): Typed {
  const { now } = at;
  if (now) {
    const link = `[${now.words}](${href})`;
    const end = now.start + link.length;
    return {
      text: `${text.slice(0, now.start)}${link}${text.slice(now.end)}`,
      start: end,
      end,
    };
  }
  const chosen = text.slice(at.start, at.end).trim();
  if (chosen || !title) return wrapSelection(text, at.start, at.end, '[', `](${href})`);
  const link = `[${title.replace(/[[\]]/g, '')}](${href})`;
  const end = at.start + link.length;
  return { text: `${text.slice(0, at.start)}${link}${text.slice(at.end)}`, start: end, end };
}

/** The text with a link's words left, and its address gone. */
export function withoutLink(text: string, link: TextLink): Typed {
  const end = link.start + link.words.length;
  return {
    text: `${text.slice(0, link.start)}${link.words}${text.slice(link.end)}`,
    start: link.start,
    end,
  };
}

/** A list block's items as the textarea shows them, one a line, and back. */
export const itemsToText = (items: readonly string[]) => items.join('\n');
export const textToItems = (text: string) => text.split('\n');
