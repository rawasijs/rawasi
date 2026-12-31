import { useDroppable } from '@dnd-kit/core';
import { useTranslation } from 'react-i18next';
import type { CmsCalendarEntry } from '@starter/api-types';
import { DraggableEntry, EntryLink } from './EntryLink';
import { keyOf } from './look';

const SHOWN = 3;

/** A day of the month: what is on it, and what is dropped there when it has not gone by. */
export function DayCell({
  day,
  today,
  outside,
  entries,
  movable,
}: {
  day: string;
  today: string;
  /** Of the month before or after. */
  outside: boolean;
  entries: CmsCalendarEntry[];
  movable: (e: CmsCalendarEntry) => boolean;
}) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: day, disabled: day < today });
  const list = (some: CmsCalendarEntry[]) => (
    <ul className="flex flex-col gap-1">
      {some.map((e) => (
        <li key={keyOf(e)}>
          {e.state === 'scheduled' && movable(e) ? (
            <DraggableEntry entry={e} />
          ) : (
            <EntryLink entry={e} />
          )}
        </li>
      ))}
    </ul>
  );
  const number = day === today ? 'bg-brand font-bold text-on-brand' : outside ? 'text-faint' : '';
  return (
    <td
      ref={setNodeRef}
      className={`h-[116px] border-e border-b border-line-soft p-1.5 align-top last:border-e-0 ${isOver ? 'bg-brand-wash' : outside ? 'bg-ground' : ''}`}
    >
      <time
        dateTime={day}
        className={`num mb-1 inline-flex size-7 items-center justify-center rounded-full text-[13px] ${number}`}
      >
        {Number(day.slice(8))}
      </time>
      {list(entries.slice(0, SHOWN))}
      {entries.length > SHOWN && (
        <details className="mt-1">
          <summary className="cursor-pointer px-1 text-[12.5px] font-semibold text-brand">
            {t('cms.calendar.more', { count: entries.length - SHOWN })}
          </summary>
          <div className="mt-1">{list(entries.slice(SHOWN))}</div>
        </details>
      )}
    </td>
  );
}
