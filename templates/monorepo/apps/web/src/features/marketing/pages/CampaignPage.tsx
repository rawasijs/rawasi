import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import type { MarketingPage } from '@starter/api-types';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { Button, ButtonLink } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { useFromPage } from '@/components/records/address';
import { TextField } from '@/components/records/fields';
import {
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { StateChip } from '@/features/cms/components/StateChip';
import { pathOf } from '@/features/cms/entries/kinds';
import { LeadsHere } from '@/features/cms/links/Sources';
import { CampaignField } from '../CampaignField';
import { channelName } from '../channels';
import { PeriodTabs } from '../period/PeriodBar';
import { USUAL, usePeriod } from '../period/usePeriod';
import { DaysCard } from '../report/DaysCard';
import { ResultsTable } from '../report/ResultsTable';
import { Totals } from '../report/Totals';
import { ON_THE_SITE, PAGES, PAGES_KEY } from './kind';
import { ShareCard } from './ShareCard';

/** One campaign's page: what it brought and from where, whose it is, and the links to share it by. */
export function CampaignPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={PAGES_KEY}
      read={api.marketing.pages.get}
      back={{ to: PAGES, label: t('marketing.pages.title') }}
    >
      {(page, back) => page && <PageRecord page={page} back={back} />}
    </OpenRecord>
  );
}

const start = (page: MarketingPage | undefined) => ({
  campaign: page?.campaign ?? '',
  audience: page?.audience ?? '',
});
type Values = ReturnType<typeof start>;
const check = (v: Values) => ({
  body: { campaign: v.campaign || null, audience: v.audience.trim() || null },
  errors: {},
});

function PageRecord({ page, back }: { page: MarketingPage; back: ListLink }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const fromHere = useFromPage(page.title);
  const form = useRecord({
    row: page,
    start,
    check,
    update: api.marketing.pages.save,
    queryKey: PAGES_KEY,
  });
  const copy = useMutation({
    mutationFn: () => api.marketing.pages.duplicate(page.id),
    onSuccess: (made) => {
      for (const queryKey of [PAGES_KEY, ...ON_THE_SITE])
        void client.invalidateQueries({ queryKey });
      toast(t('marketing.pages.duplicated'));
      void navigate(`${PAGES}/${made.id}`);
    },
    onError: () => toast(t('cms.pages.notDuplicated')),
  });
  return (
    <RecordPage
      resource="cms-pages"
      queryKey={PAGES_KEY}
      also={ON_THE_SITE}
      row={page}
      form={form}
      back={back}
      title={page.title}
      mark={<StateChip state={page.state} />}
      subtitle={
        page.updatedBy
          ? t('cms.edited', { name: page.updatedBy.name, when: ago(page.updatedAt) })
          : t('cms.editedAt', { when: ago(page.updatedAt) })
      }
      actions={
        <>
          <ButtonLink to={`/cms/pages/${page.id}`} state={fromHere} icon="edit">
            {t('marketing.pages.edit')}
          </ButtonLink>
          {page.state === 'published' && (
            <ButtonLink
              to={page.url}
              target="_blank"
              rel="noreferrer"
              variant="secondary"
              icon="external"
            >
              {t('cms.viewOnSite')}
            </ButtonLink>
          )}
          {can('cms-pages:create') && (
            <Button
              variant="secondary"
              icon="copy"
              busy={copy.isPending}
              onClick={() => copy.mutate()}
            >
              {t('marketing.pages.duplicate')}
            </Button>
          )}
        </>
      }
      remove={{
        run: () => api.cms.pages.remove(page.id),
        title: t('cms.pages.remove.title', { name: page.title }),
        text: t('marketing.pages.removeText'),
        note: <LeadsHere path={pathOf('page', page)} />,
      }}
      before={<Brought page={page} />}
      after={
        <>
          <ShareCard page={page} campaign={form.values.campaign} />
          {can('cms-pages:update') && <Release page={page} />}
        </>
      }
    >
      <FormSection title={t('marketing.pages.whom')}>
        <CampaignField
          value={form.values.campaign}
          onChange={(name) => form.set('campaign', name)}
          hint={t('marketing.pages.campaignHint')}
          error={form.error('campaign')}
        />
        <TextField
          form={form}
          name="audience"
          label={t('marketing.pages.audience')}
          hint={t('marketing.pages.audienceHint')}
          maxLength={200}
        />
      </FormSection>
    </RecordPage>
  );
}

/** What came of it in the days chosen, day by day and by where they came from. */
function Brought({ page }: { page: MarketingPage }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const period = usePeriod();
  const days = period.days ?? USUAL;
  const q = useQuery({
    queryKey: [...PAGES_KEY, page.id, 'report', days],
    queryFn: () => api.marketing.pages.report(page.id, { days }),
    placeholderData: keepPreviousData,
  });
  if (q.isPending)
    return (
      <Card>
        <Skeleton rows={5} />
      </Card>
    );
  if (q.isError)
    return (
      <Card>
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </Card>
    );
  const { numbers, previous, sources } = q.data;
  // Nobody can have seen it yet: what is next, instead of a row of noughts.
  if (page.state !== 'published' && !numbers.visits && !previous.visits)
    return (
      <p className="flex items-start gap-3 rounded-2xl border border-line bg-brand-wash p-4 text-ink-2 sm:p-5">
        <Icon name="info" size={20} className="mt-0.5 shrink-0 text-brand" />
        {t('marketing.pages.draft')}
      </p>
    );
  const asked = numbers.leads + numbers.applications;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodTabs days={days} onChange={period.pick} />
        {can('cms-messages:view') && (
          <Link
            to={`/cms/messages?pageId=${page.id}`}
            className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-brand no-underline hover:underline"
          >
            <Icon name="mail" size={18} />
            {t('marketing.pages.requests')}
          </Link>
        )}
      </div>
      <div
        aria-busy={q.isPlaceholderData || undefined}
        className={`flex min-w-0 flex-col gap-5 ${q.isPlaceholderData ? 'opacity-60' : ''}`}
      >
        <Totals now={numbers} before={previous} />
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
          <DaysCard days={q.data.days} total={numbers} />
          <Card aria-labelledby="sources" className="min-w-0 overflow-hidden">
            <CardHeader id="sources" title={t('marketing.pages.sources')} />
            {sources.length === 0 ? (
              <p className="px-4 pb-5 text-muted">{t('marketing.nothing')}</p>
            ) : (
              <>
                {asked > 0 && (
                  <p className="-mt-2.5 px-4 pb-3 text-[13px] text-muted">
                    {t('marketing.pages.sourcesHint')}
                  </p>
                )}
                <ResultsTable
                  rows={sources.map((s) => ({
                    id: `${s.channel} ${s.campaign}`,
                    name: s.channel ? channelName(s.channel) : t('marketing.unknown'),
                    note: s.campaign && <bdi>{s.campaign}</bdi>,
                    results: s,
                  }))}
                  lead={t('marketing.channel')}
                  total={asked}
                  columns={['visits', 'leads']}
                />
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/** No longer a campaign's: it stays on the site, among the site's own pages. */
function Release({ page }: { page: MarketingPage }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const release = useMutation({
    mutationFn: () => api.marketing.pages.release(page.id),
    onSuccess: async () => {
      toast(t('marketing.pages.release.done'));
      for (const queryKey of ON_THE_SITE) void client.invalidateQueries({ queryKey });
      await navigate(PAGES, { replace: true });
      void client.invalidateQueries({ queryKey: PAGES_KEY });
    },
  });
  return (
    <div>
      <Button
        variant="ghost"
        icon="page"
        onClick={() => {
          release.reset();
          setAsking(true);
        }}
      >
        {t('marketing.pages.release.action')}
      </Button>
      <ConfirmDialog
        open={asking}
        calm
        title={t('marketing.pages.release.title', { name: page.title })}
        text={t('marketing.pages.release.text')}
        confirm={t('marketing.pages.release.confirm')}
        busy={release.isPending}
        error={release.error}
        onConfirm={() => release.mutate()}
        onClose={() => setAsking(false)}
      />
    </div>
  );
}
