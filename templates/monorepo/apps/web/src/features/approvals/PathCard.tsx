import { useTranslation } from 'react-i18next';
import type { ApprovalRequestDetail } from '@starter/api-types';
import type { Tone } from '@starter/shared';
import { ago } from '@starter/shared';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';

type Step = ApprovalRequestDetail['steps'][number];
const TONES: Record<Step['state'], Tone> = {
  done: 'brand',
  current: 'amber',
  waiting: 'plain',
  rejected: 'danger',
  skipped: 'stone',
};

/** The steps a request goes through: who decides on each, and what they said. */
export function PathCard({ steps }: { steps: Step[] }) {
  const { t } = useTranslation();
  return (
    <Card aria-label={t('approvals.path')} className="overflow-hidden">
      <CardHeader title={t('approvals.path')} />
      <ol>
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 border-t border-line-soft px-4 py-3.5">
            <span
              aria-hidden="true"
              className={`num mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${s.state === 'done' ? 'bg-brand text-on-brand' : 'bg-sunken text-ink-2'}`}
            >
              {s.state === 'done' ? <Icon name="check" size={15} /> : i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h3 className="font-semibold">{s.name}</h3>
                <Chip tone={TONES[s.state]}>{t(`approvals.states.${s.state}`)}</Chip>
              </div>
              <p className="text-sm text-muted">
                {s.approvers.map((a) => a.name ?? t('approvals.types.unknown')).join('، ')}
                {s.approvers.length + s.required > 2 &&
                  ` · ${t('approvals.required', { count: s.required })}`}
              </p>
              {s.decisions.map((d, n) => (
                <div key={n} className="rounded-xl bg-sunken px-3 py-2 text-sm">
                  <p>
                    <span className="font-semibold">{d.by?.name ?? t('approvals.gone')}</span>{' '}
                    <span className={d.decision === 'reject' ? 'text-danger' : 'text-brand'}>
                      {t(`approvals.said.${d.decision}`)}
                    </span>
                    {d.onBehalfOf && (
                      <span className="text-muted">
                        {' '}
                        {t('approvals.inPlaceOf', { name: d.onBehalfOf.name })}
                      </span>
                    )}
                    <span className="text-faint"> · {ago(d.at)}</span>
                  </p>
                  {d.comment && (
                    <p dir="auto" className="mt-0.5 break-words whitespace-pre-wrap">
                      {d.comment}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
