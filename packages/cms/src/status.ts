/**
 * Where an entry stands, as stored: `draft` (only the team sees it), `published` (the public
 * sees it from `publishedAt` on) or `archived` (taken down, kept).
 */
export const CONTENT_STATUSES = ['draft', 'published', 'archived'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/** As people read it: a published entry whose time has not come is `scheduled`. */
export const PUBLISH_STATES = ['draft', 'scheduled', 'published', 'archived'] as const;
export type PublishState = (typeof PUBLISH_STATES)[number];

export interface Publishable {
  status: ContentStatus;
  /** When it goes (or went) public; a published entry always has one. */
  publishedAt: Date | string | null;
}

const time = (value: Date | string | null): number | null => {
  if (value === null) return null;
  const t = (value instanceof Date ? value : new Date(value)).getTime();
  return Number.isNaN(t) ? null : t;
};

export function isContentStatus(value: unknown): value is ContentStatus {
  return typeof value === 'string' && (CONTENT_STATUSES as readonly string[]).includes(value);
}

/** The state to show: draft, scheduled (published, its time still ahead), published or archived. */
export function publishState(entry: Publishable, now: Date): PublishState {
  if (entry.status !== 'published') return entry.status;
  const at = time(entry.publishedAt);
  return at !== null && at > now.getTime() ? 'scheduled' : 'published';
}

/** Whether the public sees it now: published, and its time has come. */
export function isLive(entry: Publishable, now: Date): boolean {
  const at = time(entry.publishedAt);
  return entry.status === 'published' && at !== null && at <= now.getTime();
}
