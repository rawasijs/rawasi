import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { useFromPage } from '@/components/records/address';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { ErrorState, Skeleton } from '@/components/States';
import { DueOn } from './FollowUpState';
import { kindOf } from './kinds';

/** Whom this person goes back to today, the latest first: on the home page. */
export function MyFollowUpsCard() {
  const { t } = useTranslation();
  const from = useFromPage(t('nav.home'));
  const query = { assignee: 'me', limit: 5 };
  const q = useQuery({
    queryKey: [...keys.followUps, 'list', query],
    queryFn: () => api.followUps.list(query),
  });
  return (
    <Card aria-label={t('followUps.whose.me')} className="overflow-hidden">
      <CardHeader
        title={t('followUps.whose.me')}
        aside={
          <Link
            to="/follow-ups?assignee=me"
            className="text-sm font-semibold text-brand no-underline"
          >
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
          {t('followUps.empty.now')}
        </p>
      ) : (
        <ul>
          {q.data.data.map((f) => (
            <li key={f.entityId} className="border-t border-line-soft">
              <Link
                to={f.page}
                state={from}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-ink no-underline hover:bg-sunken"
              >
                <Icon name={kindOf(f.entityType).icon} className="shrink-0 text-brand" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <bdi className="font-semibold">{f.subject?.name ?? t('followUps.gone')}</bdi>
                  {f.subject?.about && (
                    <span className="truncate text-[13px] text-muted">{f.subject.about}</span>
                  )}
                </span>
                <span className="text-[13px]">
                  <DueOn state={f} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
