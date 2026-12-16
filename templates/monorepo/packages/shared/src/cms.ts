import type { Tone } from './status';

/** A page's or a post's state as people read it. */
export const PUBLISH_STATES = ['draft', 'scheduled', 'published', 'archived'] as const;
export type PublishStateName = (typeof PUBLISH_STATES)[number];

/** The list's views by state: all, or one state. */
export const CONTENT_FILTERS = ['all', ...PUBLISH_STATES] as const;
export type ContentFilter = (typeof CONTENT_FILTERS)[number];

export const toContentFilter = (value: string | null | undefined): ContentFilter =>
  CONTENT_FILTERS.find((s) => s === value) ?? 'all';

/** The tint of a state: public in brand blue, waiting in amber, taken down in stone. */
export function publishTone(state: string): Tone {
  if (state === 'published') return 'brand';
  if (state === 'scheduled') return 'amber';
  if (state === 'archived') return 'stone';
  return 'plain';
}

/** A file's size as people read it: 820 B, 14 KB, 2.4 MB. */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}
