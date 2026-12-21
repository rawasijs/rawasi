import { newSection } from '@rawasi/cms';
import type { Block, SectionDefinition } from '@starter/api-types';
import { newBlock, type PlainBlockType } from '../editing';

/** What the library offers: a section of the project's catalogue, or a plain block of text. */
export type LibraryItem = { section: SectionDefinition } | { block: PlainBlockType };

/** A new part of the page, empty, ready to be filled. */
export const partOf = (item: LibraryItem): Block =>
  'section' in item ? newSection(item.section) : newBlock(item.block);
