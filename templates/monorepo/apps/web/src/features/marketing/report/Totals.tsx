import { percentChange } from '@rawasi/shared';
import { useTranslation } from 'react-i18next';
import { whole } from '@starter/shared';
import { aboutOf, figureOf, inRiyals, MEASURES, type Figures, type Measure } from './measures';

/** These are said even when they are nothing; the rest, once there was something of them. */
const ALWAYS: readonly Measure[] = ['visits', 'contacts', 'leads', 'leadRate'];

/** What a period brought and cost, each figure against the days before it. */
export function Totals({ now, before }: { now: Figures; before: Figures }) {
  const { t } = useTranslation();
  const shown = MEASURES.filter((m) => ALWAYS.includes(m) || now[m] || before[m]);
  // A page published this week has no days before to be compared with.
  const compared = shown.some((m) => before[m]);
  return (
    <section aria-label={t('marketing.report.total')} className="flex flex-col gap-2">
      {/* As many in a row as fit, and the last row filled too. */}
      <dl className="flex flex-wrap gap-px overflow-hidden rounded-2xl border border-line bg-line-soft">
        {shown.map((m) => (
          <Total key={m} measure={m} now={now[m] ?? null} before={before[m] ?? null} />
        ))}
      </dl>
      {compared && <p className="text-[13px] text-faint">{t('marketing.change.before')}</p>}
    </section>
  );
}

function Total({
  measure,
  now,
  before,
}: {
  measure: Measure;
  now: number | null;
  before: number | null;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex min-w-36 flex-[1_1_auto] flex-col bg-surface px-4 py-3.5 whitespace-nowrap sm:px-5">
      <dt className="text-sm text-muted">{t(`marketing.measures.${measure}`)}</dt>
      <dd className="flex flex-col">
        <span className="font-display text-[25px] leading-snug font-semibold sm:text-[28px]">
          {now === null ? '—' : figureOf(measure, now)}
          {now !== null && inRiyals(measure) && (
            <span className="ms-1 text-[13px] font-normal text-muted">{t('common.sar')}</span>
          )}
        </span>
        {now !== null && before !== null && <Change measure={measure} now={now} before={before} />}
      </dd>
    </div>
  );
}

/** More or less than the days before, in words: the colour only says whether that is good. */
function Change({ measure, now, before }: { measure: Measure; now: number; before: number }) {
  const { t } = useTranslation();
  const { is, good } = aboutOf(measure);
  const change = percentChange(now, before);
  if (change === null) return null;
  const percent = Math.round(Math.abs(change) * 100);
  if (percent === 0)
    return <span className="text-[13px] text-muted">{t('marketing.change.same')}</span>;
  const way = change > 0 ? 'up' : 'down';
  const tone = good === null ? 'text-muted' : good === way ? 'text-brand' : 'text-danger';
  return (
    <span className={`text-[13px] font-medium ${tone}`}>
      {/* «أعلى بـ 50%» of a rate would be read as 50 more in each hundred. */}
      {is === 'percent'
        ? t('marketing.change.was', { value: figureOf(measure, before) })
        : t(`marketing.change.${way}`, { percent: whole(percent) })}
    </span>
  );
}
