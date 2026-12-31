import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { useFromPage } from '@/components/records/address';
import { ErrorState, Skeleton } from '@/components/States';

/** What waits for this person to agree, the oldest first: on the home page. */
export function WaitingCard() {
  const { t } = useTranslation();
  const from = useFromPage(t('nav.home'));
  const query = { scope: 'waiting', limit: 5 } as const;
  const q = useQuery({
    queryKey: [...keys.approvals, 'home', query],
    queryFn: () => api.approvals.list(query),
  });
  return (
    <Card aria-label={t('approvals.scopes.waiting')} className="overflow-hidden">
      <CardHeader
        title={t('approvals.scopes.waiting')}
        aside={
          <Link to="/approvals" className="text-sm font-semibold text-brand no-underline">
            {t('home.all')}
          </Link>
        }
      />
      {q.isPending ? (
        <Skeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <p className="flex items-center gap-2.5 border-t border-line-soft px-4 py-5 text-muted">
          <Icon name="check" className="text-brand" />
          {t('approvals.empty')}
        </p>
      ) : (
        <ul>
          {q.data.data.map((r) => (
            <li key={r.id} className="border-t border-line-soft">
              <Link
                to={`/approvals/${r.id}`}
                state={from}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-ink no-underline hover:bg-sunken"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <bdi className="font-semibold">{r.title}</bdi>
                  <span className="truncate text-[13px] text-muted">
                    {[r.typeName, r.requester?.name].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="text-[13px] text-muted">{ago(r.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
