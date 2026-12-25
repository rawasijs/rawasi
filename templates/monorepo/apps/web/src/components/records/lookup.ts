import type { LookupParams } from '@rawasi/react-hooks';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import type { LookupQuery, LookupRow, Page } from '@starter/api-types';
import { pickLabel } from '@starter/shared';
import { api } from '@/api/client';

/** What a picker shows for a row: a module's say `label`, people and roles `name`, pages `title`. */
export const labelOf = (row: LookupRow) =>
  pickLabel(row, 'label') || pickLabel(row, 'name') || pickLabel(row, 'title');

/** What a picker reads: one page of a list the API searches (`GET /<resource>/lookup`). */
export type LookupPage = (query: LookupQuery) => Promise<Page<LookupRow>>;

/** The choice a list is read inside: a region's cities (`{ regionId }`). */
export type Within = Record<string, string | undefined>;

/** A module's own list, inside another choice when it depends on one. */
export const listOf =
  (resource: string, within?: Within): LookupPage =>
  (q) =>
    api.lookup(resource, { ...q, ...within });

export const queryOf = (q: LookupParams): LookupQuery => ({
  ...q,
  includeIds: q.includeIds?.join(','),
});

/** The name of what is chosen, asked for alone: an address or a saved record holds only its id. */
export function useChosenName(key: QueryKey, read: LookupPage, id: string | undefined) {
  const named = useQuery({
    queryKey: [...key, 'lookup', id],
    queryFn: async () => {
      const page = await read({ includeIds: id ?? '', limit: 1 });
      const row = page.data.find((r) => r.id === id);
      return row ? labelOf(row) : '';
    },
    enabled: Boolean(id),
    staleTime: Infinity,
  });
  return id ? named.data || '…' : undefined;
}
