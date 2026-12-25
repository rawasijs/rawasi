/**
 * How long caches keep each kind of answer. Pages: a CDN keeps them a minute and serves a stale
 * copy up to ten while it fetches a new one; browsers always ask again. What is personal or
 * changes per visit (search, the contact form, previews): never kept.
 */
export const CACHE = {
  page: 'public, max-age=0, s-maxage=60, stale-while-revalidate=600',
  none: 'no-store',
  file: 'public, max-age=300',
} as const;

/** A route's `headers` export for a page anyone may cache; what its form is answered never is. */
export const pageHeaders = ({ actionHeaders }: { actionHeaders?: Headers } = {}) => ({
  'Cache-Control': actionHeaders?.get('Cache-Control') ?? CACHE.page,
});

/** A route's `headers` export for what is never cached. */
export const privateHeaders = () => ({ 'Cache-Control': CACHE.none });
