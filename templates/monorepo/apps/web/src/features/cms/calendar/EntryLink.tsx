import { useDraggable } from '@dnd-kit/core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '@/components/Icon';
import { VisuallyHidden } from '@/components/Layout';
import { keyOf, timeOf, type Dated } from './look';

const LOOK = {
  scheduled: 'bg-amber-soft text-amber',
  published: 'bg-brand-soft text-brand',
  draft: 'bg-sunken text-ink-2',
} as const;

/** An entry's line: what it is, its title, and when it goes out if it has not. */
export function EntryLook({ entry: e }: { entry: Dated }) {
  const { t } = useTranslation();
  return (
    <span
      className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] font-medium ${LOOK[e.state]}`}
    >
      <Icon name={e.kind === 'post' ? 'post' : 'page'} size={13} className="shrink-0" />
      <span dir="auto" className="min-w-0 flex-1 truncate">
        {e.title}
      </span>
      {e.state === 'scheduled' && e.at && (
        <span className="num shrink-0 opacity-80">{timeOf(e.at)}</span>
      )}
      <VisuallyHidden>{t(`cms.states.${e.state}`)}</VisuallyHidden>
    </span>
  );
}

/** The way to its page, where its day is changed from the keyboard too. */
export function EntryLink({ entry: e }: { entry: Dated }) {
  return (
    <Link
      to={`/cms/${e.kind === 'post' ? 'posts' : 'pages'}/${e.id}`}
      title={e.at ? `${e.title} · ${timeOf(e.at)}` : e.title}
      draggable={false}
      className="block rounded-lg no-underline hover:brightness-95"
    >
      <EntryLook entry={e} />
    </Link>
  );
}

/** One that may be dragged onto a day. */
export function DraggableEntry({ entry }: { entry: Dated }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: keyOf(entry), data: entry });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      className={`cursor-grab touch-manipulation ${isDragging ? 'opacity-40' : ''}`}
    >
      <EntryLink entry={entry} />
    </div>
  );
}
