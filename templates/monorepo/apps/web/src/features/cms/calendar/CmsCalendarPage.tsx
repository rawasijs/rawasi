import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { useCan } from '@rawasi/react-hooks';
import { businessToday } from '@rawasi/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { civilDate, SITE_LOCALES, today } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, ButtonLink, IconButton } from '@/components/Button';
import { Select } from '@/components/Field';
import { Card, PageHeader } from '@/components/Layout';
import { EmptyState, ErrorState } from '@/components/States';
import { DayCell } from './DayCell';
import { Drafts } from './Drafts';
import { EntryLink, EntryLook } from './EntryLink';
import { dayName, keyOf, monthName, type Dated } from './look';
import { monthGrid, shiftMonth } from './month';
import { WhenDialog } from './WhenDialog';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * What went out and what is set to, day by day: a month as a grid, a list on a phone. Whoever may
 * publish drags what is scheduled, or a draft, onto a day.
 */
export function CmsCalendarPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const [params, setParams] = useSearchParams();
  const [held, setHeld] = useState<Dated | null>(null);
  const [dropped, setDropped] = useState<{ entry: Dated; day: string } | null>(null);
  // A press alone still opens the entry.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const now = today();
  const asked = params.get('month');
  const month = asked && MONTH.test(asked) ? asked : now.slice(0, 7);
  const locale = SITE_LOCALES.find((l) => l === params.get('locale'));
  const days = monthGrid(month);
  const range = { from: days[0]!, to: days.at(-1)! };
  const q = useQuery({
    queryKey: [...keys.cms.calendar, range],
    queryFn: () => api.cms.calendar(range),
    placeholderData: keepPreviousData,
  });
  const entries = (q.data ?? []).filter((e) => !locale || e.locale === locale);
  const on = (day: string) => entries.filter((e) => businessToday(new Date(e.at)) === day);
  const movable = (e: Pick<Dated, 'kind'>) =>
    can(e.kind === 'post' ? 'cms-posts:publish' : 'cms-pages:publish');
  const set = (name: string, value: string | null) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  const drop = ({ active, over }: DragEndEvent) => {
    setHeld(null);
    const entry = active.data.current as Dated | undefined;
    const day = over && String(over.id);
    // Put back where it was: nothing to ask.
    if (entry && day && !(entry.at && businessToday(new Date(entry.at)) === day))
      setDropped({ entry, day });
  };
  const busy = days.filter((d) => d.startsWith(month) && on(d).length > 0);
  const publisher = can('cms-posts:publish');

  return (
    <>
      <PageHeader
        title={t('cms.calendar.title')}
        subtitle={t(publisher ? 'cms.calendar.subtitle' : 'cms.calendar.view')}
        actions={
          can('cms-posts:create') && (
            <ButtonLink to="/cms/posts/new" icon="plus">
              {t('cms.posts.add')}
            </ButtonLink>
          )
        }
      />
      <DndContext
        sensors={sensors}
        // The day under the pointer, however wide what it holds is.
        collisionDetection={pointerWithin}
        onDragStart={({ active }) => setHeld(active.data.current as Dated)}
        onDragCancel={() => setHeld(null)}
        onDragEnd={drop}
      >
        <div className="flex flex-col gap-4">
          <Card className="min-w-0 overflow-clip" aria-label={monthName(month)}>
            <div className="flex flex-wrap items-center gap-2 p-3">
              <IconButton
                icon="back"
                label={t('cms.calendar.before')}
                onClick={() => set('month', shiftMonth(month, -1))}
              />
              <h2
                className="min-w-36 text-center font-display text-lg font-semibold"
                aria-live="polite"
              >
                {monthName(month)}
              </h2>
              <IconButton
                icon="forward"
                label={t('cms.calendar.after')}
                onClick={() => set('month', shiftMonth(month, 1))}
              />
              {month !== now.slice(0, 7) && (
                <Button variant="ghost" onClick={() => set('month', null)}>
                  {t('cms.calendar.today')}
                </Button>
              )}
              <Select
                className="ms-auto w-40"
                aria-label={t('cms.language')}
                value={locale ?? ''}
                onChange={(e) => set('locale', e.target.value || null)}
              >
                <option value="">{t('cms.calendar.bothLanguages')}</option>
                {SITE_LOCALES.map((l) => (
                  <option key={l} value={l}>
                    {t(`cms.locales.${l}`)}
                  </option>
                ))}
              </Select>
            </div>
            {q.isError ? (
              <ErrorState error={q.error} onRetry={() => void q.refetch()} />
            ) : (
              <>
                <table
                  className="hidden w-full table-fixed border-collapse border-t border-line-soft md:table"
                  aria-busy={q.isPending}
                >
                  <thead>
                    <tr>
                      {days.slice(0, 7).map((d) => (
                        <th
                          key={d}
                          scope="col"
                          className="border-b border-line-soft bg-ground px-2 py-2 text-start text-[12.5px] font-semibold text-muted"
                        >
                          {dayName(d)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: days.length / 7 }, (_, w) => (
                      <tr key={w}>
                        {days.slice(w * 7, w * 7 + 7).map((d) => (
                          <DayCell
                            key={d}
                            day={d}
                            today={now}
                            outside={!d.startsWith(month)}
                            entries={on(d)}
                            movable={movable}
                          />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex flex-col gap-4 border-t border-line-soft p-3 md:hidden">
                  {busy.length === 0 && !q.isPending && (
                    <EmptyState icon="calendar">{t('cms.calendar.empty')}</EmptyState>
                  )}
                  {busy.map((d) => (
                    <section key={d} aria-label={civilDate(d)}>
                      <h3 className="mb-1.5 text-[13px] font-semibold text-muted">
                        {dayName(d)} {civilDate(d, false)}
                      </h3>
                      <ul className="flex flex-col gap-1.5">
                        {on(d).map((e) => (
                          <li key={keyOf(e)}>
                            <EntryLink entry={e} />
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              </>
            )}
          </Card>
          {publisher && <Drafts locale={locale} />}
        </div>
        <DragOverlay>{held && <EntryLook entry={held} />}</DragOverlay>
      </DndContext>
      {dropped && <WhenDialog {...dropped} onClose={() => setDropped(null)} />}
    </>
  );
}
