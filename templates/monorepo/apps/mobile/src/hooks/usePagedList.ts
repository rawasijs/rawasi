import { useCallback, useEffect } from 'react';
import { useFocusEffect } from 'expo-router';
import type { Page } from '@starter/api-types';
import type { PagedState, PagedStore } from '@/store';
import { errorMessage } from '@/utils/errors';

/**
 * Loads a paged list into its slice: the first page when the filters change, the next as the list
 * nears its end, page one again on pull to refresh, and when a change elsewhere made it stale.
 * `fetchPage` must be stable (module level or `useCallback`).
 */
export function usePagedList<T, F>(
  store: PagedStore<T, F>,
  fetchPage: (filters: F, page: number) => Promise<Page<T>>,
) {
  const state: PagedState<T, F> = store();

  const load = useCallback(
    async (mode: 'loading' | 'refreshing' | 'more') => {
      const { filters, page, totalPages, status, setStatus, setPage, setError } = store.getState();
      if (mode === 'more' && (status !== 'ready' || page >= totalPages)) return;
      setStatus(mode);
      try {
        const next = await fetchPage(filters, mode === 'more' ? page + 1 : 1);
        // The filters changed while this page was on its way: its rows are not wanted.
        if (store.getState().filters !== filters) return;
        setPage(next, mode === 'more');
      } catch (e) {
        if (store.getState().filters === filters) setError(errorMessage(e));
      }
    },
    [store, fetchPage],
  );

  // New filters put the list back to idle; two changes in one batch leave the status the same,
  // so the filters are watched too.
  useEffect(() => {
    if (state.status === 'idle') void load('loading');
  }, [state.status, state.filters, load]);

  useFocusEffect(
    useCallback(() => {
      if (store.getState().stale) void load('refreshing');
    }, [store, load]),
  );

  return {
    ...state,
    refresh: () => load('refreshing'),
    loadMore: () => load('more'),
    retry: () => load('loading'),
  };
}
