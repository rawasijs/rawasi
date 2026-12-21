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
): { text: string; start: number; end: number } {
  const selected = text.slice(start, end);
  // Spaces stay outside the markers: `** bold **` would not be bold.
  const lead = selected.length - selected.trimStart().length;
  const trail = selected.length - selected.trimEnd().length;
  const s = start + lead;
  const e = Math.max(s, end - trail);
  const wrapped = `${text.slice(0, s)}${before}${text.slice(s, e)}${after}${text.slice(e)}`;
  return { text: wrapped, start: s + before.length, end: e + before.length };
}

/** A list block's items as the textarea shows them, one a line, and back. */
export const itemsToText = (items: readonly string[]) => items.join('\n');
export const textToItems = (text: string) => text.split('\n');
