import type { Tone } from './status';

/** A page's or a post's state as people read it. */
export const PUBLISH_STATES = ['draft', 'scheduled', 'published', 'archived'] as const;
export type PublishStateName = (typeof PUBLISH_STATES)[number];

/** The tint of a state: public in brand blue, waiting in amber, taken down in stone. */
export function publishTone(state: string): Tone {
  if (state === 'published') return 'brand';
  if (state === 'scheduled') return 'amber';
  if (state === 'archived') return 'stone';
  return 'plain';
}
