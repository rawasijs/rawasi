import type { Block, SectionBlock } from '@rawasi/cms';

/** The section that stands on a page for one kept once (`/cms/shared-sections`). */
export const SHARED_SECTION = 'shared';
/** The list its `pick` chooses from. */
export const SHARED_LIST = 'shared-sections';

/** The shared section a block stands for, by its id; null for a part of the page's own. */
export const sharedIdOf = (b: Block): string | null =>
  b.type === 'section' && b.section === SHARED_SECTION && typeof b.data.section === 'string'
    ? b.data.section
    : null;

/**
 * A body with each shared section in the place of the one that names it: what it says and how it
 * looks are its own, when and on which screens it shows, and its name in links, the page's. One that
 * is gone leaves nothing.
 */
export const withShared = (
  blocks: readonly Block[],
  kept: ReadonlyMap<string, SectionBlock>,
): Block[] =>
  blocks.flatMap((b) => {
    const id = sharedIdOf(b);
    if (id === null || b.type !== 'section') return [b];
    const shared = kept.get(id);
    if (!shared) return [];
    const { hidden, from, to, screens, anchor } = b.style;
    return [{ ...shared, style: { ...shared.style, hidden, from, to, screens, anchor } }];
  });
