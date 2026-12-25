import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { civilDate, today, whole } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { AreaChart } from '@/components/AreaChart';

const PERIODS = { 7: 'week', 30: 'month', 90: 'quarter' } as const;
type Days = keyof typeof PERIODS;
const DAYS: Days[] = [7, 30, 90];

/** The site's visits day by day, against as many days before: the home page's picture. */
export function VisitsCard() {
  const { t } = useTranslation();
  const [days, setDays] = useState<Days>(30);
  const q = useQuery({
    queryKey: [...keys.cms.visits, days],
    queryFn: () => api.cms.visits({ days }),
    placeholderData: keepPreviousData,
  });
  const visits = q.data?.visits ?? 0;
  const before = q.data?.previousVisits ?? 0;
  const change = before > 0 ? Math.round((visits / before - 1) * 100) : null;
  const now = today();
  return (
    <section
      aria-label={t('cms.visits.title')}
      className="flex flex-col gap-3 rounded-2xl bg-nav px-5 pt-5 pb-3 text-nav-ink"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="text-[15px] text-nav-muted">{t('cms.visits.title')}</h2>
          <p
            className="num font-display text-[44px] leading-[1.15] font-semibold"
            aria-live="polite"
          >
            {q.data ? whole(visits) : '…'}
          </p>
          {change !== null && (
            <p className="text-sm text-nav-muted">
              {change === 0
                ? t('cms.visits.same')
                : t(change > 0 ? 'cms.visits.more' : 'cms.visits.less', {
                    percent: Math.abs(change),
                  })}
            </p>
          )}
        </div>
        <div
          role="group"
          aria-label={t('cms.visits.period')}
          className="flex gap-0.5 rounded-[10px] bg-nav-raised p-[3px]"
        >
          {DAYS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={days === n}
              onClick={() => setDays(n)}
              className={`min-h-9 rounded-lg px-3 text-sm font-medium ${days === n ? 'bg-nav-ink text-nav' : 'text-nav-muted hover:text-nav-ink'}`}
            >
              {t(`cms.visits.days.${PERIODS[n]}`)}
            </button>
          ))}
        </div>
      </div>
      {q.isError ? (
        <p role="alert" className="pb-6 text-nav-muted">
          {t('errors.load')}
        </p>
      ) : q.data && visits === 0 && before === 0 ? (
        <p className="py-10 text-center text-nav-muted">{t('cms.visits.none')}</p>
      ) : (
        <AreaChart
          points={(q.data?.days ?? []).map((d) => ({
            // Said by its name: it is lower only because it is not over.
            label: d.day === now ? t('common.today') : civilDate(d.day, false),
            value: d.visits,
          }))}
          format={whole}
          summary={t('cms.visits.summary', { visits: whole(visits), days })}
        />
      )}
    </section>
  );
}
