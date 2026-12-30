import type { Block } from '@starter/api-types';

/** The section that stands on a page for one kept once (`common/shared-blocks.ts` in the API). */
export const SHARED = 'shared';

/** The shared section a part stands for, by its id; null for one of the page's own. */
export const sharedIdOf = (b: Block): string | null =>
  b.type === 'section' &&
  b.section === SHARED &&
  typeof b.data.section === 'string' &&
  b.data.section
    ? b.data.section
    : null;
