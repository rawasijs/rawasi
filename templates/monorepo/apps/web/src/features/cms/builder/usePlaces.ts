import { nextFreeSlug, outlineOf, slugify } from '@rawasi/cms';
import type { EntryState } from '../entries/useEntry';
import type { PagePlace } from '../links/context';
import { changePart, type Body } from './body';
import { gistOf, useSectionWords } from './words';

/** The page's parts as a link sees them, and the name one is given when a link first needs it. */
export function usePlaces(body: Body, chosen: number | null, setBody: EntryState['setBody']) {
  const words = useSectionWords();
  const headings = outlineOf(body.blocks).map((h) => h.id);
  const places = body.blocks.flatMap((block, i): PagePlace[] => {
    const about = { id: body.keys[i]!, name: words.part(block), gist: gistOf(block) };
    if (block.type === 'heading')
      return [{ ...about, anchor: headings.shift() ?? null, offered: false }];
    if (block.type !== 'section') return [];
    const offered = i !== chosen && !block.style.hidden;
    return [{ ...about, anchor: block.style.anchor, offered }];
  });
  const anchorOf = (id: string): string => {
    const place = places.find((p) => p.id === id);
    if (!place || place.anchor) return place?.anchor ?? '';
    const anchor = nextFreeSlug(
      slugify(place.gist || place.name, 40) || 'section',
      places.flatMap((p) => p.anchor ?? []),
    );
    setBody((b) => {
      const index = b.keys.indexOf(id);
      const block = b.blocks[index];
      return block?.type === 'section'
        ? changePart(b, index, { ...block, style: { ...block.style, anchor } })
        : b;
    });
    return anchor;
  };
  return { places, anchorOf };
}
