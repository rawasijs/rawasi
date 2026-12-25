import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { paginated } from '@rawasi/shared';
import { useDebouncedValue } from '../use-debounced-value';
import { useListState } from '../use-list-state';
import { useLookup } from '../use-lookup';
import { Can, PermissionsProvider, useCan } from '../permissions';

afterEach(() => vi.useRealTimers());

const FILTERS = ['status', 'connectionIds'] as const;

function useUrlList(initial: string) {
  const [params, setParams] = useState(new URLSearchParams(initial));
  return {
    list: useListState({
      searchParams: params,
      setSearchParams: setParams,
      filterKeys: FILTERS,
      sortKeys: ['createdAt'],
    }),
    params,
  };
}

describe('useListState', () => {
  it('reads page, search, filters and sort from the URL', () => {
    const { result } = renderHook(() =>
      useUrlList('page=3&search=abc&status=open&status=late&sort=-createdAt&junk=1&limit=500'),
    );
    expect(result.current.list).toMatchObject({
      page: 3,
      limit: 100,
      search: 'abc',
      sort: '-createdAt',
      filters: { status: ['open', 'late'] },
      activeFilterCount: 2,
    });
    expect(result.current.list.query).toEqual({
      page: 3,
      limit: 100,
      search: 'abc',
      sort: '-createdAt',
      status: ['open', 'late'],
    });
  });
  it('ignores a sort the list does not allow', () => {
    const { result } = renderHook(() => useUrlList('sort=password'));
    expect(result.current.list.sort).toBeUndefined();
  });
  it('goes back to page 1 when a filter or search changes', () => {
    const { result } = renderHook(() => useUrlList('page=4'));
    act(() => result.current.list.setFilter('status', ['open']));
    expect(result.current.params.toString()).toBe('status=open');
    act(() => result.current.list.setPage(2));
    act(() => result.current.list.setSearch('x'));
    expect(result.current.list.page).toBe(1);
  });
  it('clears search and filters but keeps the rest', () => {
    const { result } = renderHook(() => useUrlList('search=a&status=open&limit=50'));
    act(() => result.current.list.clearAll());
    expect(result.current.params.toString()).toBe('limit=50');
  });
});

describe('useDebouncedValue', () => {
  it('waits for the value to settle', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 300), {
      initialProps: { v: 'a' },
    });
    rerender({ v: 'ab' });
    expect(result.current).toBe('a');
    act(() => void vi.advanceTimersByTime(300));
    expect(result.current).toBe('ab');
  });
});

describe('useLookup', () => {
  type Item = { id: string };
  const page = (ids: string[], p: number, totalPages: number) =>
    paginated<Item>(
      ids.map((id) => ({ id })),
      totalPages * 15,
      p,
      15,
    );

  it('loads 15 with the selection included, then more on scroll, without duplicates', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(page(['sel', 'a', 'b'], 1, 2))
      .mockResolvedValueOnce(page(['b', 'c'], 2, 2));
    const { result } = renderHook(() =>
      useLookup<Item>({ fetchPage, getId: (i) => i.id, includeIds: ['sel'], debounceMs: 0 }),
    );
    await waitFor(() => expect(result.current.items.map((i) => i.id)).toEqual(['sel', 'a', 'b']));
    expect(fetchPage).toHaveBeenCalledWith({
      search: undefined,
      page: 1,
      limit: 15,
      includeIds: ['sel'],
    });
    expect(result.current.hasMore).toBe(true);
    act(() => result.current.loadMore());
    await waitFor(() =>
      expect(result.current.items.map((i) => i.id)).toEqual(['sel', 'a', 'b', 'c']),
    );
    expect(fetchPage).toHaveBeenLastCalledWith({ search: undefined, page: 2, limit: 15 });
    expect(result.current.hasMore).toBe(false);
  });

  it('drops a late answer for an older search', async () => {
    let resolveOld: (v: unknown) => void = () => undefined;
    const fetchPage = vi.fn((p: { search?: string }) =>
      p.search === 'new'
        ? Promise.resolve(page(['new'], 1, 1))
        : new Promise((r) => (resolveOld = r)).then(() => page(['old'], 1, 1)),
    );
    const { result } = renderHook(() =>
      useLookup<Item>({ fetchPage, getId: (i) => i.id, debounceMs: 0 }),
    );
    act(() => result.current.setSearch('new'));
    await waitFor(() => expect(result.current.items.map((i) => i.id)).toEqual(['new']));
    await act(async () => {
      resolveOld(null);
      await Promise.resolve();
    });
    expect(result.current.items.map((i) => i.id)).toEqual(['new']);
  });

  it('says when its items answer what is typed, and when they are still the last search’s', async () => {
    const fetchPage = vi.fn((p: { search?: string }) =>
      p.search === 'broken'
        ? Promise.reject(new Error('offline'))
        : Promise.resolve(page(['a'], 1, 1)),
    );
    const { result } = renderHook(() =>
      useLookup<Item>({ fetchPage, getId: (i) => i.id, debounceMs: 0 }),
    );
    expect(result.current.settled).toBe(false);
    await waitFor(() => expect(result.current.settled).toBe(true));
    act(() => result.current.setSearch('new'));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.settled).toBe(false);
    await waitFor(() => expect(result.current.settled).toBe(true));
    act(() => result.current.setSearch('broken'));
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect(result.current.settled).toBe(false);
  });

  it('does not fetch while closed', () => {
    const fetchPage = vi.fn();
    renderHook(() => useLookup<Item>({ fetchPage, getId: (i) => i.id, enabled: false }));
    expect(fetchPage).not.toHaveBeenCalled();
  });
});

describe('permissions', () => {
  it('shows children only to holders and supports any-of', () => {
    render(
      <PermissionsProvider permissions={['tasks:view']}>
        <Can permission="tasks:view">
          <span>visible</span>
        </Can>
        <Can permission="tasks:delete" fallback={<span>read only</span>}>
          <span>delete</span>
        </Can>
        <Can anyOf={['reports:view', 'tasks:view']}>
          <span>any</span>
        </Can>
      </PermissionsProvider>,
    );
    expect(screen.getByText('visible')).toBeTruthy();
    expect(screen.getByText('read only')).toBeTruthy();
    expect(screen.queryByText('delete')).toBeNull();
    expect(screen.getByText('any')).toBeTruthy();
  });
  it('lets an admin do everything', () => {
    const { result } = renderHook(() => useCan(), {
      wrapper: ({ children }) => (
        <PermissionsProvider permissions={[]} isAdmin>
          {children}
        </PermissionsProvider>
      ),
    });
    expect(result.current.can('anything:here')).toBe(true);
  });
});
