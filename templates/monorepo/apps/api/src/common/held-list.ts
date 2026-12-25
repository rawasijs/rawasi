import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import { paginated, searchKey, type Paginated } from '@rawasi/shared';

/**
 * A page of a list held whole (a setting's, a law's), as the database would give one: searched the
 * same way («احمد» finds «أحمد»), what is chosen already (`includeIds`) first on the first page.
 */
export function pageOfHeld<T>(
  all: readonly T[],
  q: Pick<ListQuery<LookupQueryDto>, 'page' | 'limit' | 'search' | 'includeIds'>,
  read: { id: (item: T) => string; words: (item: T) => string },
): Paginated<T> {
  const key = q.search ? searchKey(q.search) : '';
  const found = key ? all.filter((item) => searchKey(read.words(item)).includes(key)) : all;
  const start = (q.page - 1) * q.limit;
  const rows = found.slice(start, start + q.limit);
  const pinned =
    q.page === 1 && q.includeIds?.length
      ? all.filter((item) => q.includeIds!.includes(read.id(item)))
      : [];
  return paginated(
    [...pinned, ...rows.filter((item) => !pinned.includes(item))],
    found.length,
    q.page,
    q.limit,
  );
}
