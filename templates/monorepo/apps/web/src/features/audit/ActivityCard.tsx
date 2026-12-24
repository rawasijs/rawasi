import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Card, CardHeader } from '@/components/Layout';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { recordName } from './values';

/** Who did what last, from the activity log. */
export function ActivityCard() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.audit, { limit: 5 }],
    queryFn: () => api.audit.list({ limit: 5 }),
  });
  return (
    <Card aria-label={t('home.activity')} className="overflow-hidden">
      <CardHeader
        title={t('home.activity')}
        aside={
          <Link to="/audit" className="text-sm font-semibold text-brand no-underline">
            {t('home.all')}
          </Link>
        }
      />
      {q.isPending ? (
        <Skeleton rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState>{t('audit.empty')}</EmptyState>
      ) : (
        <ul>
          {q.data.data.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-baseline gap-x-1.5 border-t border-line-soft px-4 py-3"
            >
              <span className="font-semibold">{entry.actorName ?? t('audit.system')}</span>
              <span className="text-muted">{t(`audit.actions.${entry.action}`)}</span>
              <bdi className="min-w-0 truncate">{recordName(entry) ?? entry.entityLabel}</bdi>
              <span className="ms-auto text-[13px] text-faint">{ago(entry.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
