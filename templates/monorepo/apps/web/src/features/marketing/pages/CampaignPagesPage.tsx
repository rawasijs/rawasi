import { useTranslation } from 'react-i18next';
import type { MarketingPageRow } from '@starter/api-types';
import { ago, instantDate, PUBLISH_STATES, whole } from '@starter/shared';
import { api } from '@/api/client';
import { RecordsPage } from '@/components/records/RecordsPage';
import type { Column } from '@/components/records/types';
import { StateChip } from '@/features/cms/components/StateChip';
import { pathOf } from '@/features/cms/entries/kinds';
import { LeadsHere } from '@/features/cms/links/Sources';
import { PERIOD_WORDS, PERIODS, USUAL } from '../period/usePeriod';
import { figureOf } from '../report/measures';
import { ON_THE_SITE, PAGES, PAGES_KEY } from './kind';

/** The campaigns' pages, each with what it brought in the days chosen. */
export function CampaignPagesPage() {
  const { t } = useTranslation();
  const columns: Column<MarketingPageRow>[] = [
    {
      key: 'state',
      label: t('cms.stateFilter'),
      cell: (p) => (
        <span className="flex flex-col items-start gap-1">
          <StateChip state={p.state} />
          {p.publishedAt && p.state !== 'draft' && (
            <span className="text-[12.5px] text-faint">{instantDate(p.publishedAt)}</span>
          )}
        </span>
      ),
    },
    ...(['visits', 'contacts', 'leads'] as const).map((m) => ({
      key: m,
      label: t(`marketing.measures.${m}`),
      className: `num ${m === 'leads' ? 'font-semibold' : ''}`,
      cell: (p: MarketingPageRow) => whole(p.numbers[m]),
    })),
    {
      key: 'leadRate',
      label: t('marketing.measures.leadRate'),
      className: 'num',
      cell: ({ numbers: { leadRate } }) =>
        leadRate === null ? '—' : figureOf('leadRate', leadRate),
    },
  ];
  return (
    <RecordsPage<MarketingPageRow>
      resource="cms-pages"
      queryKey={PAGES_KEY}
      also={ON_THE_SITE}
      source={{ list: api.marketing.pages.list, remove: api.cms.pages.remove }}
      to={PAGES}
      title={t('marketing.pages.title')}
      subtitle={t('marketing.pages.subtitle')}
      add={t('marketing.pages.add')}
      empty={t('marketing.pages.empty')}
      icon="megaphone"
      searchPlaceholder={t('marketing.pages.searchPlaceholder')}
      filters={[
        {
          kind: 'select',
          key: 'state',
          label: t('cms.stateFilter'),
          all: t('marketing.pages.allStates'),
          options: PUBLISH_STATES.map((s) => ({ value: s, label: t(`cms.states.${s}`) })),
        },
        {
          kind: 'tabs',
          key: 'days',
          label: t('marketing.period.label'),
          usual: String(USUAL),
          options: PERIODS.map((d) => ({
            value: String(d),
            label: t(`cms.visits.days.${PERIOD_WORDS[d]}`),
          })),
        },
      ]}
      lead={{
        label: t('marketing.pages.page'),
        title: (p) => p.title,
        // Whose page it is; one nobody has said that of, by who touched it last.
        note: (p) =>
          [p.campaign, p.audience].filter(Boolean).join(' · ') ||
          t('cms.editedAt', { when: ago(p.updatedAt) }),
      }}
      columns={columns}
      siteLink={(p) => (p.state === 'published' ? p.url : null)}
      removeText={t('marketing.pages.removeText')}
      removeNote={(p) => <LeadsHere path={pathOf('page', p)} />}
    />
  );
}
