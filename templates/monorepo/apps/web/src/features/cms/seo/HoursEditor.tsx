import { BUSINESS_DAYS, type BusinessDay } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import type { CmsSeoSettings } from '@starter/api-types';
import { Button, IconButton } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { fieldError } from '@/lib/errors';

type Hours = CmsSeoSettings['business']['hours'][number];
const NEW_HOURS: Hours = { days: ['Sa', 'Su', 'Mo', 'Tu', 'We'], opens: '09:00', closes: '22:00' };

/** Opening hours: rows of days and the time from and to, after midnight allowed. */
export function HoursEditor({
  hours,
  onChange,
  error,
  path,
}: {
  hours: Hours[];
  onChange: (hours: Hours[]) => void;
  error: unknown;
  /** Where they are in what is saved, for their errors (`business.hours`). */
  path: string;
}) {
  const { t } = useTranslation();
  const setHours = (i: number, patch: Partial<Hours>) =>
    onChange(hours.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const toggle = (i: number, day: BusinessDay) => {
    const days = hours[i]!.days;
    setHours(i, {
      days: days.includes(day)
        ? days.filter((d) => d !== day)
        : BUSINESS_DAYS.filter((d) => d === day || days.includes(d)),
    });
  };
  return (
    <section className="flex flex-col gap-2.5" aria-label={t('cms.seo.business.hours')}>
      <h3 className="text-[13px] font-medium text-ink-2">{t('cms.seo.business.hours')}</h3>
      {hours.map((h, i) => (
        <div
          key={i}
          role="group"
          aria-label={t('cms.seo.business.row', { n: i + 1 })}
          className="flex flex-wrap items-end gap-2.5 rounded-xl bg-sunken p-2.5"
        >
          <div className="flex flex-wrap gap-1">
            {BUSINESS_DAYS.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={h.days.includes(d)}
                onClick={() => toggle(i, d)}
                className={`min-h-10 rounded-lg px-2.5 text-[13px] font-semibold ${h.days.includes(d) ? 'bg-brand text-on-brand' : 'bg-surface text-muted'}`}
              >
                {t(`cms.seo.business.days.${d}`)}
              </button>
            ))}
          </div>
          {(['opens', 'closes'] as const).map((name) => (
            <Field
              key={name}
              label={t(`cms.seo.business.${name}`)}
              error={fieldError(error, `${path}.${i}.${name}`)}
              className="w-[120px]"
            >
              {(p) => (
                <Input
                  {...p}
                  type="time"
                  dir="ltr"
                  value={h[name]}
                  onChange={(e) => setHours(i, { [name]: e.target.value })}
                />
              )}
            </Field>
          ))}
          <IconButton
            icon="trash"
            tone="danger"
            label={t('cms.seo.business.removeRow', { n: i + 1 })}
            onClick={() => onChange(hours.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      <span className="text-[12.5px] text-faint">{t('cms.seo.business.afterMidnight')}</span>
      <Button
        variant="secondary"
        icon="plus"
        className="self-start"
        disabled={hours.length >= 14}
        onClick={() => onChange([...hours, NEW_HOURS])}
      >
        {t('cms.seo.business.addRow')}
      </Button>
    </section>
  );
}
