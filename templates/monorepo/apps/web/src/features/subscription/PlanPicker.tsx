import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MySubscription, Plan, PlanChoice } from '@starter/api-types';
import { money, planName, priceFor } from '@starter/shared';
import type { Strings } from '@starter/strings';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Card, CardHeader } from '@/components/Layout';

type Interval = PlanChoice['interval'];
type Feature = keyof Strings['subscription']['features'];
type Limit = keyof Strings['subscription']['limits'];

/**
 * The plans, monthly or yearly: subscribe to one, or move to another. A move needs the first
 * invoice paid (the API says so otherwise); a cheaper one waits for the renewal.
 */
export function PlanPicker({
  plans,
  mine,
  mayChange,
  busy,
  onChoose,
}: {
  plans: Plan[];
  mine: MySubscription;
  mayChange: boolean;
  busy: boolean;
  onChoose: (choice: PlanChoice, isNew: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const current = mine.subscription?.status === 'canceled' ? null : mine.subscription;
  const [interval, chooseInterval] = useState<Interval>(current?.interval ?? 'month');
  // A feature or a limit the copy has no words for shows by its key.
  const features = (plan: Plan) =>
    plan.features.map((f) =>
      i18n.exists(`subscription.features.${f}`) ? t(`subscription.features.${f as Feature}`) : f,
    );
  const limits = (plan: Plan) =>
    Object.entries(plan.limits)
      .filter(([key]) => i18n.exists(`subscription.limits.${key}`))
      .map(([key, count]) => t(`subscription.limits.${key as Limit}`, { count }));

  return (
    <Card aria-labelledby="plans-title">
      <CardHeader
        id="plans-title"
        title={t('subscription.plans')}
        aside={
          <div className="flex gap-1 rounded-[10px] bg-sunken p-1" role="group">
            {(['month', 'year'] as const).map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={interval === i}
                onClick={() => chooseInterval(i)}
                className={`min-h-9 rounded-[8px] px-3 text-sm ${interval === i ? 'bg-surface font-semibold text-ink shadow-sm' : 'text-muted'}`}
              >
                {t(`subscription.interval.${i}`)}
              </button>
            ))}
          </div>
        }
      />
      <ul className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
        {plans.map((plan) => {
          const price = priceFor(plan, interval);
          const isCurrent = current?.plan === plan.key && current.interval === interval;
          return (
            <li
              key={plan.key}
              className={`flex flex-col gap-2 rounded-[12px] border p-4 ${isCurrent ? 'border-brand bg-brand-wash' : 'border-line'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold">{planName(plan)}</h3>
                {isCurrent && <Chip tone="brand">{t('subscription.current')}</Chip>}
              </div>
              {price === undefined ? (
                <p className="text-sm text-muted">—</p>
              ) : (
                <p className="flex flex-col">
                  <span className="text-xl font-semibold tabular-nums">
                    {t(`subscription.per.${interval}`, { amount: money(price) })}
                  </span>
                  <span className="text-[12.5px] text-faint">{t('subscription.vatIncluded')}</span>
                </p>
              )}
              <ul className="flex flex-col gap-1 text-sm text-muted">
                {plan.trialDays > 0 && !mine.subscription && (
                  <li>{t('subscription.trialDays', { count: plan.trialDays })}</li>
                )}
                {limits(plan).map((line) => (
                  <li key={line}>{line}</li>
                ))}
                {features(plan).map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              {mayChange &&
                price !== undefined &&
                !isCurrent &&
                current?.status !== 'incomplete' && (
                  <Button
                    className="mt-auto"
                    variant={current ? 'secondary' : 'primary'}
                    busy={busy}
                    onClick={() =>
                      onChoose(
                        { plan: plan.key, interval, quantity: current?.quantity ?? 1 },
                        !current,
                      )
                    }
                  >
                    {current ? t('subscription.switchTo') : t('subscription.choose')}
                  </Button>
                )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
