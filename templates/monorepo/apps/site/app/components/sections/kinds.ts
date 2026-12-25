import type { Block, SectionBlock } from '@starter/api-types';
import { str } from './data';

/** The section a page opens with, if it does with one. */
const opening = (blocks: readonly Block[]): SectionBlock | null => {
  const first = blocks.find((b) => b.type !== 'section' || !b.style.hidden);
  return first?.type === 'section' ? first : null;
};

/** Whether a page opens on a film: the header may lie over it. */
export const opensOnFilm = (blocks: readonly Block[]) => {
  const type = opening(blocks)?.section;
  return type === 'scenes' || type === 'film';
};

/** Sections whose title is the page's own (`<h1>`) when they open it. */
const TITLED = new Set(['hero', 'offer', 'form']);
/** Whether what a page opens with says its title: another is not needed. */
export const opensWithTitle = (blocks: readonly Block[]) => {
  const first = opening(blocks);
  return (
    opensOnFilm(blocks) || (!!first && TITLED.has(first.section) && !!str(first.data, 'title'))
  );
};
export const hasSections = (blocks: readonly Block[]) => blocks.some((b) => b.type === 'section');
