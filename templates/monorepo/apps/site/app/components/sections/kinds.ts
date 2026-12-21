import type { Block } from '@starter/api-types';

/** Whether a page opens on a film: the header may lie over it. */
export const opensOnFilm = (blocks: readonly Block[]) => {
  const first = blocks.find((b) => b.type !== 'section' || !b.style.hidden);
  return first?.type === 'section' && (first.section === 'scenes' || first.section === 'film');
};
export const hasSections = (blocks: readonly Block[]) => blocks.some((b) => b.type === 'section');
