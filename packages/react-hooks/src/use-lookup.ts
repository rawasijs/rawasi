import { useCallback, useEffect, useRef, useState } from 'react';
import { PAGINATION, type Paginated } from '@rawasi/shared';
import { useDebouncedValue } from './use-debounced-value';

export interface LookupParams {
  search?: string;
  page: number;
  limit: number;
  includeIds?: string[];
}

export interface UseLookupOptions<T> {
  /** Calls the API's lookup endpoint (through the app's store or API module). */
  fetchPage: (params: LookupParams) => Promise<Paginated<T>>;
  getId: (item: T) => string;
  /** Ids already chosen (editing a record), so their labels show even when not on page 1. */
  includeIds?: string[];
  limit?: number;
  debounceMs?: number;
  /** Fetch only while the dropdown is open. */
  enabled?: boolean;
}

export interface LookupState<T> {
  items: T[];
  search: string;
  setSearch: (search: string) => void;
  loading: boolean;
  /**
   * The items answer what is typed now: false from a letter typed until its answer is here, while
   * the list still shows the one before. What is chosen without looking (Enter) waits for it.
   */
  settled: boolean;
  error: unknown;
  hasMore: boolean;
  /** Next page of 15: call it when the list is scrolled to the bottom. */
  loadMore: () => void;
}

/**
 * A searchable dropdown's data: 15 at a time, server-side search as you type (debounced), more on
 * scroll, and the current selection always present. Answers that arrive late for an old search
 * are dropped.
 */
export function useLookup<T>(options: UseLookupOptions<T>): LookupState<T> {
  const limit = options.limit ?? PAGINATION.LOOKUP_LIMIT;
  const enabled = options.enabled ?? true;
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, options.debounceMs ?? 300);
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  /** The search the items are the answer to. */
  const [answered, setAnswered] = useState<string | null>(null);
  const latest = useRef(0);
  const opts = useRef(options);
  opts.current = options;
  const includeKey = (options.includeIds ?? []).join(',');

  const load = useCallback(
    async (pageToLoad: number, term: string) => {
      const ticket = ++latest.current;
      setLoading(true);
      setError(null);
      try {
        const res = await opts.current.fetchPage({
          search: term || undefined,
          page: pageToLoad,
          limit,
          ...(pageToLoad === 1 && includeKey ? { includeIds: includeKey.split(',') } : {}),
        });
        if (ticket !== latest.current) return;
        setItems((prev) => {
          const merged = pageToLoad === 1 ? res.data : [...prev, ...res.data];
          const seen = new Set<string>();
          return merged.filter((it) => {
            const id = opts.current.getId(it);
            if (seen.has(id)) return false;
            seen.add(id);
            return true;
          });
        });
        setAnswered(term);
        setPage(pageToLoad);
        setTotalPages(res.meta.totalPages);
      } catch (e) {
        if (ticket === latest.current) setError(e);
      } finally {
        if (ticket === latest.current) setLoading(false);
      }
    },
    [limit, includeKey],
  );

  useEffect(() => {
    if (enabled) void load(1, debounced);
  }, [enabled, debounced, load]);

  return {
    items,
    search,
    setSearch,
    loading,
    settled: answered === search,
    error,
    hasMore: page < totalPages,
    loadMore: () => {
      if (!loading && page < totalPages) void load(page + 1, debounced);
    },
  };
}
