import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { civilDate, today } from '@starter/shared';
import { AreaChart } from '@/components/AreaChart';
import { Icon } from '@/components/Icon';
import { figureOf, inRiyals } from './measures';

/** What is counted day by day; the first three are always there to choose. */
const DAILY = [
  'visits',
  'leads',
  'contacts',
  'applications',
  'purchases',
  'revenue',
  'spend',
] as const;
type Daily = (typeof DAILY)[number];
const ALWAYS: readonly Daily[] = ['visits', 'leads', 'contacts'];

/** One measure day by day, and all of them in a table for who wants the figures. */
export function DaysCard({
  days,
  total,
}: {
  /** The oldest first, quiet ones too. */
  days: readonly ({ day: string } & Partial<Record<Daily, number>>)[];
  total: Partial<Record<Daily, number>>;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<Daily>('visits');
  const offered = DAILY.filter((m) => ALWAYS.includes(m) || total[m]);
  // Another period may have nothing of what was picked in the one before.
  const measure = offered.includes(picked) ? picked : 'visits';
  const name = t(`marketing.measures.${measure}`);
  const sum = total[measure] ?? 0;
  const now = today();
  const say = (m: Daily, value: number) =>
    inRiyals(m) ? `${figureOf(m, value)} ${t('common.sar')}` : figureOf(m, value);
  return (
    <section
      aria-label={t('marketing.chart.title')}
      className="flex min-w-0 flex-col gap-3 rounded-2xl bg-nav px-4 pt-4 pb-2 text-nav-ink sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] text-nav-muted">{t('marketing.chart.title')}</h2>
        <div
          role="radiogroup"
          aria-label={t('marketing.chart.shown')}
          className="-mx-1 flex max-w-full gap-0.5 overflow-x-auto rounded-[10px] bg-nav-raised p-[3px] [scrollbar-width:none]"
        >
          {offered.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={m === measure}
              onClick={() => setPicked(m)}
              className={`min-h-9 shrink-0 rounded-lg px-3 text-sm font-medium ${m === measure ? 'bg-nav-ink text-nav' : 'text-nav-muted hover:text-nav-ink'}`}
            >
              {t(`marketing.measures.${m}`)}
            </button>
          ))}
        </div>
      </div>
      {days.length > 1 && sum > 0 ? (
        <AreaChart
          points={days.map((d) => ({
            // Said by its name: it is lower only because it is not over.
            label: d.day === now ? t('common.today') : civilDate(d.day, false),
            value: d[measure] ?? 0,
          }))}
          format={(value) => say(measure, value)}
          summary={t('marketing.chart.summary', { measure: name, total: say(measure, sum) })}
        />
      ) : (
        <p className="py-12 text-center text-nav-muted">
          {/* One day is a figure, not a line. */}
          {sum > 0 ? `${name}: ${say(measure, sum)}` : t('marketing.nothing')}
        </p>
      )}
      <details className="group border-t border-nav-muted/25">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[13.5px] font-medium text-nav-muted hover:text-nav-ink">
          <Icon name="down" size={16} className="transition-transform group-open:rotate-180" />
          {t('marketing.chart.table')}
        </summary>
        <div className="mb-2 max-h-80 overflow-auto rounded-xl bg-surface text-ink">
          <table className="t">
            <thead className="sticky top-0">
              <tr>
                <th scope="col">{t('marketing.chart.day')}</th>
                {offered.map((m) => (
                  <th scope="col" key={m}>
                    {t(`marketing.measures.${m}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.toReversed().map((d) => (
                <tr key={d.day}>
                  <th scope="row" className="whitespace-nowrap">
                    {civilDate(d.day)}
                  </th>
                  {offered.map((m) => (
                    <td key={m} className="num">
                      {figureOf(m, d[m] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
