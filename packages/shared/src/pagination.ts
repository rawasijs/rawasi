/** Every list: `page` is 1-based, `limit` defaults to 20 and never exceeds 100. Lookups default to 15. */
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  LOOKUP_LIMIT: 15,
} as const;

/** Longest free-text `search` a list accepts. */
export const SEARCH_MAX_LENGTH = 100;

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** The one list response shape: `{ data, meta }`. */
export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  return { total, page, limit, totalPages: limit > 0 ? Math.ceil(total / limit) : 0 };
}

export function paginated<T>(data: T[], total: number, page: number, limit: number): Paginated<T> {
  return { data, meta: buildPaginationMeta(total, page, limit) };
}

/** Rows to skip for a page. */
export function pageOffset(page: number, limit: number): number {
  return (Math.max(1, page) - 1) * limit;
}

export function hasNextPage(meta: PaginationMeta): boolean {
  return meta.page < meta.totalPages;
}
