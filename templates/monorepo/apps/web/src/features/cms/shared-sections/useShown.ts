import { useMemo } from 'react';
import type { SectionCatalog } from '@rawasi/cms';
import { useQueries } from '@tanstack/react-query';
import type { Block, CmsSharedSection, MediaRef, PublicForm } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { useFormsIn } from '../forms/useFormsIn';
import { sharedIdOf } from './kinds';

/** A body as the page in the frame draws it. */
export interface ShownBody {
  blocks: Block[];
  /** The parts kept elsewhere, by their place: not typed over on this page. */
  fixed: number[];
  forms: PublicForm[];
  /** What each shared section is called, by its id. */
  names: ReadonlyMap<string, string>;
  /** The files the shared sections show, besides the page's own. */
  media: MediaRef[];
}

/** Outside the hook: the list is the same one until an answer changes. */
const found = (answers: { data?: CmsSharedSection }[]) => answers.flatMap((a) => a.data ?? []);

/**
 * What a body only names, read for the frame: its shared sections, each in its place, and its forms.
 * On the site the API puts them in by itself, the same way (`withShared`).
 */
export function useShown(
  blocks: readonly Block[],
  catalog: SectionCatalog | undefined,
  locale: 'ar' | 'en',
): ShownBody {
  const ids = useMemo(() => [...new Set(blocks.flatMap((b) => sharedIdOf(b) ?? []))], [blocks]);
  const sections = useQueries({
    queries: ids.map((id) => ({
      queryKey: [...keys.cms.sharedSections, id],
      queryFn: () => api.cms.sharedSections.get(id),
    })),
    combine: found,
  });
  const body = useMemo(() => {
    const kept = new Map(sections.map((s) => [s.id, s.block]));
    const fixed: number[] = [];
    const shown = blocks.map((b, i): Block => {
      const id = sharedIdOf(b);
      const shared = id === null ? undefined : kept.get(id);
      if (!shared || b.type !== 'section') return b;
      fixed.push(i);
      const { hidden, from, to, screens, anchor } = b.style;
      return { ...shared, style: { ...shared.style, hidden, from, to, screens, anchor } };
    });
    const names = new Map(sections.map((s) => [s.id, s.name]));
    return { blocks: shown, fixed, names, media: sections.flatMap((s) => s.media) };
  }, [blocks, sections]);
  const forms = useFormsIn(body.blocks, catalog, locale);
  return useMemo(() => ({ ...body, forms }), [body, forms]);
}
