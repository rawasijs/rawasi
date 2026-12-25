/**
 * The site's own shapes, once: the column its pages stand in, its buttons and its fields. Their
 * colours are the identity's variables, so what the staff choose reaches all of them on whatever
 * ground they stand.
 */

/** The width of every page, the header and the footer: their edges are one line. */
export const COLUMN = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
/** What is read, a line of it no longer than the eye follows. */
export const NARROW = 'mx-auto w-full max-w-3xl px-5 sm:px-8';

const BUTTON =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-7 text-center text-lg font-semibold disabled:cursor-progress disabled:opacity-60';

export const buttons = {
  /** What a section is for. */
  primary: `${BUTTON} bg-accent-fill text-on-accent hover:opacity-90`,
  /** A second one beside it. */
  outline: `${BUTTON} border border-line-strong text-ink hover:border-current`,
} as const;

export const FIELD =
  'mt-1.5 block min-h-12 w-full rounded-control border border-field bg-surface px-3.5 text-base text-ink placeholder:text-faint focus:border-brand aria-[invalid=true]:border-danger';
