import type { ReactNode } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

/**
 * A list put in order by dragging each row's handle, by finger, or from the keyboard: Space picks
 * a row up, the arrows move it, Space puts it down. `onReorder` gets the whole list as it is now.
 */
export function SortableList<T extends { id: string }>({
  items,
  nameOf,
  onReorder,
  children,
  className = 'flex flex-col gap-1',
  align = 'center',
  locked = false,
}: {
  items: T[];
  /** What the handle is called for screen readers. */
  nameOf: (item: T) => string;
  onReorder: (items: T[]) => void;
  children: (item: T) => ReactNode;
  className?: string;
  /** Where the handle stands beside a row of several lines. */
  align?: 'center' | 'start';
  /** For who may only look: no handles. */
  locked?: boolean;
}) {
  const { t } = useTranslation();
  const sensors = useSensors(
    // A few pixels before a drag starts: a press on the handle is not one.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const from = items.findIndex((x) => x.id === active.id);
    const to = items.findIndex((x) => x.id === over?.id);
    if (from >= 0 && to >= 0 && from !== to) onReorder(arrayMove(items, from, to));
  };
  const name = (id: string | number) => {
    const item = items.find((x) => x.id === id);
    return item ? nameOf(item) : '';
  };
  const place = (id: string | number | undefined) => items.findIndex((x) => x.id === id) + 1;
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: t('sort.how') },
        announcements: {
          onDragStart: ({ active }) => t('sort.picked', { name: name(active.id) }),
          onDragOver: ({ active, over }) =>
            over ? t('sort.over', { name: name(active.id), place: place(over.id) }) : undefined,
          onDragEnd: ({ active, over }) =>
            t('sort.dropped', { name: name(active.id), place: place(over?.id ?? active.id) }),
          onDragCancel: ({ active }) => t('sort.canceled', { name: name(active.id) }),
        },
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul className={className}>
          {items.map((item) => (
            <Row key={item.id} id={item.id} name={nameOf(item)} align={align} locked={locked}>
              {children(item)}
            </Row>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Row({
  id,
  name,
  align,
  locked,
  children,
}: {
  id: string;
  name: string;
  align: 'center' | 'start';
  locked: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex ${align === 'start' ? 'items-start' : 'items-center'} gap-1 bg-surface ${isDragging ? 'relative z-10 rounded-xl shadow-lg outline outline-brand' : ''}`}
    >
      {!locked && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={t('sort.handle', { name })}
          className={`flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-[10px] text-faint hover:bg-sunken active:cursor-grabbing ${align === 'start' ? 'mt-2.5' : ''}`}
        >
          <Icon name="grip" size={18} />
        </button>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}
