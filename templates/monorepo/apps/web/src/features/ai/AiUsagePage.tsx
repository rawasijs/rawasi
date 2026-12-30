import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { AiUsage, UpdateAiLimits } from '@starter/api-types';
import { civilDate, money, parseSar, sarInput, whole } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { AreaChart } from '@/components/AreaChart';
import { Chip } from '@/components/Chip';
import { Field, Input } from '@/components/Field';
import { Card, CardHeader, PageHeader, TableBox } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';

/** What the model cost the app: this month against its limit, by feature, and day by day. */
export function AiUsagePage() {
  const { t } = useTranslation();
  const usage = useQuery({ queryKey: [...keys.ai, 'usage'], queryFn: api.ai.usage });
  return (
    <>
      <PageHeader
        back={useBackToSettings()}
        title={t('ai.usage.title')}
        subtitle={t('ai.usage.subtitle')}
      />
      {usage.isPending ? (
        <Skeleton rows={6} />
      ) : usage.isError ? (
        <ErrorState error={usage.error} onRetry={() => void usage.refetch()} />
      ) : (
        <Usage usage={usage.data} />
      )}
    </>
  );
}

const TOTAL = 'total';
/** A phone has room for the cost and the limit. */
const ON_WIDE = new Set(['requests', 'tokens']);
/** What is typed for each limit, by its feature (and `total`). */
type Typed = Record<string, string>;
/** How much of a limit is spent, 0 to 100: a limit of nothing is spent already. */
const partOf = (used: number, limit: number) =>
  limit > 0 ? Math.min(100, (used / limit) * 100) : 100;

function Usage({ usage: u }: { usage: AiUsage }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const editable = can('ai-usage:update');
  const toast = useToast();
  const client = useQueryClient();
  const [typed, setTyped] = useState<Typed>({});
  const limitOf = (k: string) =>
    k === TOTAL ? u.total : (u.features.find((f) => f.feature === k)?.limit ?? null);
  const textOf = (k: string) => typed[k] ?? sarInput(limitOf(k));
  /** Halalas; null for none, undefined when it is not an amount. */
  const readOf = (k: string) =>
    textOf(k).trim() === '' ? null : (parseSar(textOf(k)) ?? undefined);
  const all: string[] = [TOTAL, ...u.features.map((f) => f.feature)];
  const wrong = all.filter((k) => readOf(k) === undefined);
  const [tried, setTried] = useState(false);
  const errorOf = (k: string) => (tried && wrong.includes(k) ? t('ai.usage.wrong') : undefined);

  const save = useMutation({
    mutationFn: (body: UpdateAiLimits) => api.ai.saveLimits(body),
    onSuccess: (now) => {
      setTyped({});
      setTried(false);
      client.setQueryData([...keys.ai, 'usage'], now);
      toast(t('ai.usage.saved'));
    },
  });
  const limitInput = (k: string, label: string) => (
    <Input
      dir="ltr"
      inputMode="decimal"
      aria-label={label}
      aria-invalid={errorOf(k) !== undefined}
      disabled={!editable}
      value={textOf(k)}
      onChange={(e) => setTyped((all) => ({ ...all, [k]: e.target.value }))}
    />
  );
  /** A feature of the project's own may have no words yet: its key then. */
  const nameOf = (feature: string) =>
    (t('ai.features', { returnObjects: true }) as Record<string, string>)[feature] ?? feature;
  const month = u.days.reduce((sum, d) => sum + d.cost, 0);
  const part = u.total === null ? 0 : partOf(u.cost, u.total);
  const sar = (halalas: number) => t('ai.usage.sar', { amount: money(halalas) });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!editable || wrong.length > 0) return;
        save.mutate({
          total: readOf(TOTAL) ?? null,
          features: u.features.map(({ feature }) => ({ feature, limit: readOf(feature) ?? null })),
        });
      }}
    >
      <Card aria-label={t('ai.usage.month')} className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-[16.5px] font-semibold">{t('ai.usage.month')}</h2>
          <p className="num font-semibold">
            {u.total === null
              ? sar(u.cost)
              : t('ai.usage.of', { used: money(u.cost), limit: money(u.total) })}
          </p>
        </div>
        {u.total !== null && (
          <div
            role="progressbar"
            aria-label={t('ai.usage.month')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(part)}
            className="h-2.5 overflow-hidden rounded-full bg-sunken"
          >
            <div
              className={`h-full rounded-full ${part >= 100 ? 'bg-danger' : part >= 80 ? 'bg-amber' : 'bg-brand'}`}
              style={{ inlineSize: `${part}%` }}
            />
          </div>
        )}
        <p className="text-[13px] text-muted">{t('ai.usage.note')}</p>
        {u.estimated > 0 && (
          <p className="rounded-xl border border-amber bg-amber-soft p-3.5 text-[13.5px]">
            {t('ai.usage.estimated', { amount: money(u.estimated) })}{' '}
            <Link to="/ai/model" className="font-semibold text-brand hover:underline">
              {t('ai.usage.writePrice')}
            </Link>
          </p>
        )}
        <Field
          label={t('ai.usage.total')}
          hint={t('ai.usage.totalHint')}
          error={errorOf(TOTAL)}
          className="mt-1 max-w-[420px]"
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              inputMode="decimal"
              disabled={!editable}
              value={textOf(TOTAL)}
              onChange={(e) => setTyped((now) => ({ ...now, total: e.target.value }))}
            />
          )}
        </Field>
      </Card>
      <Card aria-label={t('ai.usage.byFeature')} className="overflow-hidden">
        <CardHeader title={t('ai.usage.byFeature')} />
        <p className="-mt-1 px-4 pb-3 text-[13px] text-muted">{t('ai.usage.limitText')}</p>
        <TableBox>
          <table className="t">
            <thead>
              <tr>
                {(['feature', 'requests', 'tokens', 'cost', 'limit'] as const).map((k) => (
                  <th key={k} scope="col" className={ON_WIDE.has(k) ? 'max-md:hidden' : undefined}>
                    {t(`ai.usage.${k}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {u.features.map((f) => {
                const name = nameOf(f.feature);
                return (
                  <tr key={f.feature}>
                    <th scope="row" className="font-semibold">
                      <span className="flex flex-wrap items-center gap-2">
                        {name}
                        {f.limit !== null && f.cost >= f.limit && (
                          <Chip tone="danger">{t('ai.usage.reached')}</Chip>
                        )}
                      </span>
                    </th>
                    <td className="num max-md:hidden">{whole(f.requests)}</td>
                    <td className="num max-md:hidden">{whole(f.tokens)}</td>
                    <td className="num whitespace-nowrap">
                      {f.estimated > 0 && (
                        <abbr title={t('ai.usage.about')} className="me-1 no-underline">
                          ≈
                        </abbr>
                      )}
                      {sar(f.cost)}
                    </td>
                    <td>
                      <span className="block w-24 md:w-36">
                        {limitInput(f.feature, t('ai.usage.limitOf', { name }))}
                      </span>
                      {errorOf(f.feature) && (
                        <p role="alert" className="mt-1 text-[12.5px] text-danger">
                          {errorOf(f.feature)}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableBox>
      </Card>
      <Card aria-label={t('ai.usage.days')} className="flex flex-col gap-2 p-4 sm:p-5">
        <h2 className="font-display text-[16.5px] font-semibold">{t('ai.usage.days')}</h2>
        {month === 0 ? (
          <EmptyState icon="chart">{t('ai.usage.none')}</EmptyState>
        ) : (
          <div className="text-brand">
            <AreaChart
              points={u.days.map((d) => ({ label: civilDate(d.day, false), value: d.cost }))}
              format={sar}
              summary={t('ai.usage.daysSummary', { total: money(month) })}
            />
          </div>
        )}
      </Card>
      <SaveBar
        dirty={all.some((k) => textOf(k) !== sarInput(limitOf(k)))}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          setTyped({});
          setTried(false);
          save.reset();
        }}
      />
    </form>
  );
}
