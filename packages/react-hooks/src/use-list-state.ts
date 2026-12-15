import { useCallback, useMemo } from 'react';
import { PAGINATION } from '@rawasi/shared';

export interface ListStateOptions {
  /** The current URL query (React Router's `useSearchParams()[0]`, Next's `useSearchParams()`). */
  searchParams: URLSearchParams;
  /** Writes the new query to the URL (replace, so Back is not filled with every keystroke). */
  setSearchParams: (next: URLSearchParams) => void;
  /** Filters this list understands; anything else in the URL is ignored. */
  filterKeys?: readonly string[];
  defaultLimit?: number;
  /** Sort fields the API allows (`createdAt`, `-createdAt` for descending). */
  sortKeys?: readonly string[];
  defaultSort?: string;
}

export interface ListState {
  page: number;
  limit: number;
  search: string;
  sort: string | undefined;
  /** Each filter's values (a filter may repeat: `status=a&status=b`). */
  filters: Record<string, string[]>;
  /** Ready to pass to the API client as `query`. */
  query: Record<string, string | number | string[] | undefined>;
  // Plain functions (no `this`), so they can be passed on: `onPage={list.setPage}`.
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  setSearch: (search: string) => void;
  setSort: (sort: string | undefined) => void;
  setFilter: (key: string, values: string | string[] | undefined) => void;
  clearAll: () => void;
  activeFilterCount: number;
}

const positive = (value: string | null, fallback: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

/**
 * A list's page, search, filters and sort, kept in the URL so a reload, Back and a shared link
 * keep them. Changing search, a filter, the sort or the page size goes back to page 1.
 */
export function useListState(options: ListStateOptions): ListState {
  const { searchParams, setSearchParams } = options;
  const filterKeys = options.filterKeys ?? [];
  const defaultLimit = options.defaultLimit ?? PAGINATION.DEFAULT_LIMIT;

  const state = useMemo(() => {
    const page = positive(searchParams.get('page'), 1);
    const limit = Math.min(positive(searchParams.get('limit'), defaultLimit), PAGINATION.MAX_LIMIT);
    const search = searchParams.get('search') ?? '';
    const rawSort = searchParams.get('sort') ?? options.defaultSort;
    const sort =
      rawSort && (!options.sortKeys || options.sortKeys.includes(rawSort.replace(/^-/, '')))
        ? rawSort
        : options.defaultSort;
    const filters: Record<string, string[]> = {};
    for (const key of filterKeys) {
      const values = searchParams.getAll(key).filter(Boolean);
      if (values.length) filters[key] = values;
    }
    return { page, limit, search, sort, filters };
  }, [searchParams, defaultLimit, options.defaultSort, filterKeys, options.sortKeys]);

  const update = useCallback(
    (change: (p: URLSearchParams) => void, resetPage: boolean) => {
      const next = new URLSearchParams(searchParams);
      change(next);
      if (resetPage) next.delete('page');
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const setFilter = useCallback(
    (key: string, values: string | string[] | undefined) =>
      update((p) => {
        p.delete(key);
        for (const v of values === undefined ? [] : Array.isArray(values) ? values : [values])
          if (v) p.append(key, v);
      }, true),
    [update],
  );

  return {
    ...state,
    query: {
      page: state.page,
      limit: state.limit,
      search: state.search || undefined,
      sort: state.sort,
      ...state.filters,
    },
    activeFilterCount: Object.keys(state.filters).length + (state.search ? 1 : 0),
    setPage: (page) =>
      update((p) => (page > 1 ? p.set('page', String(page)) : p.delete('page')), false),
    setLimit: (limit) => update((p) => p.set('limit', String(limit)), true),
    setSearch: (search) =>
      update((p) => (search ? p.set('search', search) : p.delete('search')), true),
    setSort: (sort) => update((p) => (sort ? p.set('sort', sort) : p.delete('sort')), true),
    setFilter,
    clearAll: () =>
      update((p) => {
        p.delete('search');
        for (const k of filterKeys) p.delete(k);
      }, true),
  };
}
