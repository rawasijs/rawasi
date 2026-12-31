import { create } from 'zustand';
import type { Page } from '@starter/api-types';

/** Rows per page, as the API pages lists (20 by default, 100 at most). */
export const PAGE_SIZE = 20;

/** Where a list is: first load, pull to refresh, the next page, or settled. */
export type LoadStatus = 'idle' | 'loading' | 'refreshing' | 'more' | 'ready' | 'error';

export interface PagedState<T, F> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
  filters: F;
  status: LoadStatus;
  error: string | null;
  /** A change elsewhere touched these rows: reload when the screen is next seen. */
  stale: boolean;
  /** New filters start the list again from its first page. */
  setFilters: (filters: F) => void;
  setStatus: (status: LoadStatus) => void;
  setPage: (page: Page<T>, append: boolean) => void;
  setError: (error: string) => void;
  markStale: () => void;
}

/** How each list starts again, as it was before anyone looked at it. */
const starts: (() => void)[] = [];

/** Forgets every list, a generated module's too: what they hold belongs to somewhere else now. */
export const forgetLists = () => starts.forEach((start) => start());

/** A list the API pages (`{ data, meta }`), with its filters: one per list screen. */
export function createPagedSlice<T, F>(initialFilters: F) {
  const store = create<PagedState<T, F>>()((set) => ({
    items: [],
    total: 0,
    page: 0,
    totalPages: 0,
    filters: initialFilters,
    status: 'idle',
    error: null,
    stale: false,
    setFilters: (filters) =>
      set({ filters, items: [], page: 0, total: 0, totalPages: 0, status: 'idle', error: null }),
    setStatus: (status) => set({ status }),
    setPage: (p, append) =>
      set((s) => ({
        items: append ? [...s.items, ...p.data] : p.data,
        total: p.meta.total,
        page: p.meta.page,
        totalPages: p.meta.totalPages,
        status: 'ready',
        error: null,
        stale: false,
      })),
    setError: (error) => set({ status: 'error', error }),
    markStale: () => set({ stale: true }),
  }));
  starts.push(() => store.getState().setFilters(initialFilters));
  return store;
}

export type PagedStore<T, F> = ReturnType<typeof createPagedSlice<T, F>>;
