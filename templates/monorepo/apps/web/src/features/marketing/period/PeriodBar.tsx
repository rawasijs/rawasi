import { useTranslation } from 'react-i18next';
import { today } from '@starter/shared';
import { Field, Input } from '@/components/Field';
import { FilterTabs } from '@/components/Filters';
import { PERIOD_WORDS, PERIODS, type Days, type Period } from './usePeriod';

/** The ready periods: the last 7, 30 or 90 days. */
export function PeriodTabs({
  days,
  onChange,
}: {
  days: Days | null;
  onChange: (days: Days) => void;
}) {
  const { t } = useTranslation();
  return (
    <FilterTabs
      label={t('marketing.period.label')}
      value={String(days ?? '')}
      options={PERIODS.map((d) => ({
        value: String(d),
        label: t(`cms.visits.days.${PERIOD_WORDS[d]}`),
      }))}
      onChange={(d) => onChange(Number(d) as Days)}
    />
  );
}

/** Which days a report covers: a ready period, or from one day to another. */
export function PeriodBar({ period }: { period: Period }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
      <PeriodTabs days={period.days} onChange={period.pick} />
      <div
        role="group"
        aria-label={t('marketing.period.custom')}
        className="grid w-full grid-cols-2 gap-2.5 sm:w-auto"
      >
        {(['from', 'to'] as const).map((end) => (
          <Field key={end} label={t(`marketing.period.${end}`)}>
            {(p) => (
              <Input
                {...p}
                type="date"
                dir="ltr"
                className="min-h-10"
                max={today()}
                value={period[end]}
                onChange={(e) => period.setRange({ [end]: e.target.value })}
              />
            )}
          </Field>
        ))}
      </div>
    </div>
  );
}
