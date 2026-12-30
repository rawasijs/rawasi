import { useMemo } from 'react';
import { picksOf, type SectionCatalog } from '@rawasi/cms';
import { useQueries } from '@tanstack/react-query';
import type { Block, PublicForm } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';

/** The forms a body names, as visitors are asked them: the page in the frame shows them. */
export function useFormsIn(
  blocks: readonly Block[],
  catalog: SectionCatalog | undefined,
  locale: 'ar' | 'en',
): PublicForm[] {
  const ids = useMemo(
    () => [
      ...new Set(picksOf(blocks, catalog ?? {}).flatMap((p) => (p.from === 'forms' ? [p.id] : []))),
    ],
    [blocks, catalog],
  );
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: [...keys.cms.forms, 'shown', id, locale],
      queryFn: () => api.site.form(id, { locale }),
    })),
    combine: found,
  });
}
/** Outside the hook: the list is the same one until an answer changes. */
const found = (answers: { data?: PublicForm }[]) => answers.flatMap((a) => a.data ?? []);
