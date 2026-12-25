import { isHttpError } from '@rawasi/http';
import {
  QueryClient,
  type InvalidateOptions,
  type InvalidateQueryFilters,
  type QueryKey,
} from '@tanstack/react-query';

/**
 * After a change, an answer asked for before it is never taken. TanStack Query asks again only for what
 * is shown and was answered once: a list still loading for the filter just picked, or one the person
 * has just left, would come back with the record as it was.
 */
export class AppQueryClient extends QueryClient {
  override invalidateQueries<TKey extends QueryKey = QueryKey>(
    filters?: InvalidateQueryFilters<TKey>,
    options?: InvalidateOptions,
  ): Promise<void> {
    const { refetchType = 'active', predicate, ...which } = filters ?? {};
    // What is on screen is given up only where it is asked again at once.
    const again = refetchType === 'active' || refetchType === 'all';
    void this.cancelQueries<TKey>({
      ...which,
      predicate: (query) =>
        (query.isActive() ? again && query.state.data === undefined : true) &&
        (predicate?.(query) ?? true),
    });
    return super.invalidateQueries(filters, options);
  }
}

/** Lists stay fresh for half a minute; a 4xx is never retried (it would answer the same). */
export const queryClient = new AppQueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: (count, error) =>
        !(isHttpError(error) && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});
