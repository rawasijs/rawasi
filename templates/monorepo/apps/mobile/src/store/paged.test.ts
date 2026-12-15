import { describe, expect, it } from '@jest/globals';
import { createPagedSlice } from './paged';

const page = (ids: string[], n: number, totalPages: number) => ({
  data: ids.map((id) => ({ id })),
  meta: { total: 3, page: n, limit: 2, totalPages },
});

describe('createPagedSlice', () => {
  it('adds the next page under the first, and starts again on new filters', () => {
    const store = createPagedSlice<{ id: string }, { search: string }>({ search: '' });
    store.getState().setPage(page(['a', 'b'], 1, 2), false);
    store.getState().setPage(page(['c'], 2, 2), true);
    expect(store.getState().items.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(store.getState()).toMatchObject({ page: 2, total: 3, status: 'ready' });

    store.getState().setFilters({ search: 'سارة' });
    expect(store.getState()).toMatchObject({
      items: [],
      page: 0,
      status: 'idle',
      filters: { search: 'سارة' },
    });
  });

  it('remembers that a change elsewhere made it stale until the next page arrives', () => {
    const store = createPagedSlice<{ id: string }, { search: string }>({ search: '' });
    store.getState().markStale();
    expect(store.getState().stale).toBe(true);
    store.getState().setPage(page(['a'], 1, 1), false);
    expect(store.getState().stale).toBe(false);
  });
});
