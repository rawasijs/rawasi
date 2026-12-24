import { useState } from 'react';
import { LOCAL_TYPES, ORGANIZATION_TYPES, pageTitle } from '@rawasi/cms';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { CmsSeoSettings } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Field, Input, Select } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { SaveBar } from '@/components/SaveBar';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Switch } from '@/components/Switch';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';
import { fieldError } from '@/lib/errors';
import { sameData } from '@/lib/same';
import { TabsLine } from '../components/Choice';
import { SeoChecks } from '../components/SeoChecks';
import { BrokenLinks } from './BrokenLinks';
import { BusinessCard } from './BusinessCard';
import { OnePage } from './OnePage';
import { SeoScore } from '../components/SeoScore';
import { useSite } from '../useSite';

const TABS = ['page', 'health', 'settings'] as const;
const PAGE_SIZE = 20;

/** The site in search: how ready each page is, and what search engines and analytics are told. */
export function CmsSeoPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const [params, setParams] = useSearchParams();
  const tabs = TABS.filter((x) => x !== 'settings' || can('cms-settings:view'));
  const tab = tabs.find((x) => x === params.get('tab')) ?? 'page';
  return (
    <>
      <PageHeader
        back={useBackToSettings()}
        title={t('cms.seo.title')}
        subtitle={t('cms.seo.subtitle')}
      />
      <TabsLine
        label={t('cms.seo.part')}
        value={tab}
        options={tabs.map((value) => ({ value, label: t(`cms.seo.tabs.${value}`) }))}
        onChange={(value) => setParams(value === 'page' ? {} : { tab: value }, { replace: true })}
      />
      {tab === 'page' ? (
        <OnePage />
      ) : tab === 'health' ? (
        <>
          <BrokenLinks />
          <Health />
        </>
      ) : (
        <Settings />
      )}
    </>
  );
}

function Health() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const query = { page, limit: PAGE_SIZE };
  const q = useQuery({
    queryKey: [...keys.cms.seo, 'health', query],
    queryFn: () => api.cms.seo.health(query),
  });
  if (q.isPending) return <Skeleton rows={5} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const { data, total, score, weak } = q.data;
  if (total === 0)
    return (
      <Card>
        <EmptyState>{t('cms.seo.none')}</EmptyState>
      </Card>
    );
  return (
    <>
      <Card className="flex flex-wrap items-center gap-4 p-[18px]">
        <SeoScore score={score} size="size-16" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="font-display text-[17px] font-semibold">
            {weak === 0 ? t('cms.seo.allGood') : t('cms.seo.weak', { count: weak, total })}
          </h2>
          <p className="text-muted">{t('cms.seo.weakHint')}</p>
        </div>
      </Card>
      <Card aria-label={t('cms.seo.tabs.health')}>
        <ul className="divide-y divide-line-soft">
          {data.map((e) => (
            <li key={e.id} className="flex flex-wrap items-start gap-3.5 p-4">
              <SeoScore score={e.score} />
              <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-2">
                <span className="flex flex-col">
                  <span className="font-semibold">{e.title}</span>
                  <span dir="ltr" className="truncate text-end text-[12.5px] text-faint">
                    {decodeURI(e.path)}
                  </span>
                </span>
                {e.problems.length > 0 ? (
                  <SeoChecks checks={e.problems} columns />
                ) : (
                  <span className="text-brand">{t('cms.seo.ready')}</span>
                )}
              </div>
              <Link
                to={`/cms/seo?kind=${e.kind}&id=${e.id}`}
                aria-label={t('cms.seo.fixIt', { name: e.title })}
                className="inline-flex min-h-11 items-center rounded-[10px] border border-brand px-4 font-semibold text-brand no-underline hover:bg-brand-wash"
              >
                {t('cms.seo.fix')}
              </Link>
            </li>
          ))}
        </ul>
        <Pagination page={page} limit={PAGE_SIZE} total={total} onPage={setPage} />
      </Card>
    </>
  );
}

function Settings() {
  const q = useQuery({
    queryKey: keys.cms.seo,
    queryFn: api.cms.seo.get,
    refetchOnWindowFocus: false,
  });
  if (q.isPending) return <Skeleton rows={5} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <SettingsForm initial={q.data} />;
}

const VERIFICATION = ['google', 'bing', 'meta', 'pinterest'] as const;
const ANALYTICS = ['ga4', 'gtm', 'metaPixel', 'tiktokPixel', 'snapPixel'] as const;
const EXAMPLES = {
  ga4: 'G-AB12CD34EF',
  gtm: 'GTM-AB12CD3',
  metaPixel: '123456789012345',
  tiktokPixel: 'C4ABCDEF1234567890',
  snapPixel: '00000000-0000-0000-0000-000000000000',
} as const;

function SettingsForm({ initial }: { initial: CmsSeoSettings }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const site = useSite().data;
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(saved);
  const set = (patch: Partial<CmsSeoSettings>) => setValues((v) => ({ ...v, ...patch }));
  const save = useMutation({
    mutationFn: () => api.cms.seo.save(values),
    onSuccess: (now) => {
      setSaved(now);
      setValues(now);
      void client.invalidateQueries({ queryKey: keys.cms.seo });
      void client.invalidateQueries({ queryKey: keys.cms.site });
      toast(t('cms.settings.saved'));
    },
  });
  const example = pageTitle(t('cms.seo.example'), site?.name ?? '…', values.titlePattern);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <fieldset disabled={!can('cms-settings:update')} className="flex min-w-0 flex-col gap-4">
        <legend className="sr-only">{t('cms.seo.tabs.settings')}</legend>
        <Card className="flex flex-col gap-4 pb-4">
          <CardHeader title={t('cms.seo.engines')} />
          <div className="flex flex-col gap-4 px-4">
            <div className="flex flex-wrap gap-4">
              <Field
                label={t('cms.seo.pattern')}
                hint={t('cms.seo.patternHint', {
                  example,
                  interpolation: { escapeValue: false },
                })}
                error={fieldError(save.error, 'titlePattern')}
                className="flex-[1_1_280px]"
              >
                {(p) => (
                  <Input
                    {...p}
                    dir="ltr"
                    placeholder="{title} | {site}"
                    value={values.titlePattern ?? ''}
                    onChange={(e) => set({ titlePattern: e.target.value || null })}
                  />
                )}
              </Field>
              <Field
                label={t('cms.seo.organization')}
                hint={t('cms.seo.organizationHint')}
                className="flex-[1_1_280px]"
              >
                {(p) => (
                  <Select
                    {...p}
                    value={values.organizationType}
                    onChange={(e) =>
                      set({
                        organizationType:
                          ORGANIZATION_TYPES.find((x) => x === e.target.value) ?? 'Organization',
                      })
                    }
                  >
                    {ORGANIZATION_TYPES.map((x) => (
                      <option key={x} value={x}>
                        {t(`cms.seo.organizations.${x}`)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <div className="flex flex-col">
              {(['hideSite', 'blockAi', 'indexNow'] as const).map((name) => (
                <Switch key={name} checked={values[name]} onChange={(on) => set({ [name]: on })}>
                  <span className="flex flex-col py-1">
                    <span className="font-medium">{t(`cms.seo.${name}`)}</span>
                    <span className="text-[12.5px] text-faint">{t(`cms.seo.${name}Hint`)}</span>
                  </span>
                </Switch>
              ))}
            </div>
          </div>
        </Card>
        {LOCAL_TYPES.includes(values.organizationType) && (
          <BusinessCard
            value={values.business}
            onChange={(business) => set({ business })}
            error={save.error}
          />
        )}
        <Card className="flex flex-col gap-3 pb-4">
          <CardHeader title={t('cms.seo.verification')} />
          <p className="px-4 text-muted">{t('cms.seo.verificationHint')}</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3 px-4">
            {VERIFICATION.map((name) => (
              <Field
                key={name}
                label={t(`cms.seo.engineNames.${name}`)}
                error={fieldError(save.error, `verification.${name}`)}
              >
                {(p) => (
                  <Input
                    {...p}
                    dir="ltr"
                    value={values.verification[name] ?? ''}
                    onChange={(e) =>
                      set({
                        verification: { ...values.verification, [name]: e.target.value || null },
                      })
                    }
                  />
                )}
              </Field>
            ))}
          </div>
        </Card>
        <Card className="flex flex-col gap-3 pb-4">
          <CardHeader title={t('cms.seo.analytics')} />
          <p className="px-4 text-muted">{t('cms.seo.analyticsHint')}</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3 px-4">
            {ANALYTICS.map((name) => (
              <Field
                key={name}
                label={t(`cms.seo.tools.${name}`)}
                error={fieldError(save.error, `analytics.${name}`)}
              >
                {(p) => (
                  <Input
                    {...p}
                    dir="ltr"
                    placeholder={EXAMPLES[name]}
                    value={values.analytics[name] ?? ''}
                    onChange={(e) =>
                      set({ analytics: { ...values.analytics, [name]: e.target.value || null } })
                    }
                  />
                )}
              </Field>
            ))}
          </div>
        </Card>
      </fieldset>
      <SaveBar
        dirty={!sameData(values, saved)}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          setValues(saved);
          save.reset();
        }}
        wholeAddress
      />
    </form>
  );
}
