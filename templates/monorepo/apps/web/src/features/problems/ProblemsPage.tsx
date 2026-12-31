import { useTranslation } from 'react-i18next';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { RecordsPage } from '@/components/records/RecordsPage';
import { useBackToSettings } from '@/layout/settings';
import { ServerCard } from './ServerCard';
import { codeOf } from './words';

const SOURCES = ['api', 'job', 'web', 'backup', 'server'] as const;
const STATES = ['open', 'resolved'] as const;

/** What broke in the app, each error once, the last met first; and how the server is doing. */
export function ProblemsPage() {
  const { t } = useTranslation();
  const back = useBackToSettings();
  return (
    <RecordsPage
      resource="problems"
      queryKey={keys.problems}
      source={{ list: (query) => api.platform.problems.list(query) }}
      to="/platform/problems"
      back={back}
      title={t('problems.title')}
      subtitle={t('problems.subtitle')}
      empty={t('problems.empty')}
      icon="check"
      filters={[
        {
          kind: 'tabs',
          key: 'state',
          label: t('problems.state'),
          usual: 'open',
          options: STATES.map((s) => ({ value: s, label: t(`problems.states.${s}`) })),
        },
        {
          kind: 'select',
          key: 'source',
          label: t('problems.source'),
          all: t('problems.allSources'),
          options: SOURCES.map((s) => ({ value: s, label: t(`problems.sources.${s}`) })),
        },
      ]}
      lead={{
        icon: () => 'alert',
        label: t('problems.what'),
        title: (p) => {
          const code = codeOf(p);
          return code ? t(`problems.codes.${code}`) : p.message;
        },
        note: (p) => (codeOf(p) ? null : <bdi dir="ltr">{p.place}</bdi>),
      }}
      columns={[
        {
          key: 'source',
          label: t('problems.source'),
          className: 'text-muted',
          cell: (p) => t(`problems.sources.${p.source}`),
        },
        {
          key: 'count',
          label: t('problems.times'),
          className: 'whitespace-nowrap',
          cell: (p) => t('problems.count', { count: p.count }),
        },
        {
          key: 'last',
          label: t('problems.last'),
          className: 'whitespace-nowrap text-muted',
          cell: (p) => ago(p.lastAt),
        },
      ]}
    >
      <ServerCard />
    </RecordsPage>
  );
}
