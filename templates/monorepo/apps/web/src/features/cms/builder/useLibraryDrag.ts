import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import type { IconName } from '@/components/Icon';
import { landingOf } from './body';
import type { LibraryItem } from './parts';
import type { StudioHandle } from './StudioFrame';

const EDGE = 70;
const SCROLL = 18;

interface Dragged {
  item: LibraryItem;
  name: string;
  icon: IconName;
}

/**
 * A part dragged from the library onto the page: what is dragged, before which part it would land
 * (the page moving under it at an edge), and what `DndContext` is given for it.
 */
export function useLibraryDrag(
  studio: RefObject<StudioHandle | null>,
  /** The page's parts, by number. */
  count: number,
  onLand: (item: LibraryItem, at: number) => void,
) {
  const [dragged, setDragged] = useState<Dragged | null>(null);
  const [drop, setDrop] = useState<number | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );
  const landing = () => {
    const p = pointer.current;
    const place = p && studio.current?.placeAt(p.x, p.y);
    return place ? landingOf(place.places, place.y, count) : null;
  };
  useEffect(() => {
    if (!dragged) return;
    const timer = setInterval(() => {
      const p = pointer.current;
      const place = p && studio.current?.placeAt(p.x, p.y);
      if (!place) return;
      const by = place.y < EDGE ? -SCROLL : place.y > place.height - EDGE ? SCROLL : 0;
      if (!by) return;
      studio.current?.send({ kind: 'scroll', by });
      setDrop(landingOf(place.places, place.y, count));
    }, 16);
    return () => clearInterval(timer);
  }, [dragged, count, studio]);
  const end = (land: boolean) => {
    const to = landing();
    if (land && dragged && to !== null) onLand(dragged.item, to);
    pointer.current = null;
    setDragged(null);
    setDrop(null);
  };
  return {
    dragged,
    drop,
    context: {
      sensors,
      onDragStart: ({ active }: DragStartEvent) => setDragged(active.data.current as Dragged),
      onDragMove: ({ activatorEvent, delta }: DragMoveEvent) => {
        const from = activatorEvent as Partial<PointerEvent>;
        pointer.current = { x: (from.clientX ?? 0) + delta.x, y: (from.clientY ?? 0) + delta.y };
        setDrop(landing());
      },
      onDragEnd: () => end(true),
      onDragCancel: () => end(false),
    },
  };
}
