/** The tints a status is shown on (the words say it; the colour never says it alone). */
export type Tone = 'brand' | 'amber' | 'danger' | 'stone' | 'plain';

/** A person who can sign in, or one who is stopped. */
export const activeTone = (isActive: boolean): Tone => (isActive ? 'brand' : 'stone');
