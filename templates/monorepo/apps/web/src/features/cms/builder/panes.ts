/** What the tools beside the page show: its parts (or the chosen one), the library, the page's own. */
export const PANES = ['parts', 'library', 'page'] as const;
export type Pane = (typeof PANES)[number];

/** What a page has beside its parts, in tabs. */
export const PAGE_TABS = ['page', 'seo', 'publish'] as const;
export type PageTab = (typeof PAGE_TABS)[number];

/** Ready beginnings for an empty page: the sections, in an order that tells a story. */
export const STARTS = {
  landing: ['film', 'numbers', 'cards', 'steps', 'questions', 'action'],
  about: ['split', 'numbers', 'logos', 'action'],
} as const;
export type Start = keyof typeof STARTS;
