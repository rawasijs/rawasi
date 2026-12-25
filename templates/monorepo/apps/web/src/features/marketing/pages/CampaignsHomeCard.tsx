import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { whole } from '@starter/shared';
import { api } from '@/api/client';
import { ButtonLink } from '@/components/Button';
import { Card, CardHeader } from '@/components/Layout';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { StateChip } from '@/features/cms/components/StateChip';
import { PAGES, PAGES_KEY } from './kind';

/** The last campaigns' pages, each with what it brought in 30 days: on the home page. */
export function CampaignsHomeCard() {
  const { t } = useTranslation();
  const { can } = useCan();
  const q = useQuery({
    queryKey: [...PAGES_KEY, { limit: 4 }],
    queryFn: () => api.marketing.pages.list({ limit: 4 }),
  });
  return (
    <Card aria-label={t('marketing.pages.title')} className="overflow-hidden">
      <CardHeader
        title={t('marketing.pages.title')}
        aside={
          <Link to={PAGES} className="text-sm font-semibold text-brand no-underline">
            {t('home.all')}
          </Link>
        }
      />
      {q.isPending ? (
        <Skeleton rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState
          icon="megaphone"
          action={
            can('cms-pages:create') && (
              <ButtonLink to={`${PAGES}/new`} icon="plus" variant="outline">
                {t('marketing.pages.add')}
              </ButtonLink>
            )
          }
        >
          {t('marketing.pages.empty')}
        </EmptyState>
      ) : (
        <ul>
          {q.data.data.map((p) => (
            <li key={p.id} className="border-t border-line-soft">
              <Link
                to={`${PAGES}/${p.id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-ink no-underline hover:bg-sunken"
              >
                <span className="flex min-w-0 flex-[1_1_200px] flex-col">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold">{p.title}</span>
                    {p.state !== 'published' && <StateChip state={p.state} />}
                  </span>
                  {(p.campaign || p.audience) && (
                    <span className="truncate text-[13px] text-faint">
                      {[p.campaign, p.audience].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </span>
                <span className="flex gap-4">
                  {(['visits', 'leads'] as const).map((m) => (
                    <span key={m} className="flex min-w-14 flex-col items-center">
                      <span
                        className={`num text-[17px] leading-tight font-semibold ${m === 'leads' ? 'text-brand' : ''}`}
                      >
                        {whole(p.numbers[m])}
                      </span>
                      <span className="text-[12px] text-muted">{t(`marketing.measures.${m}`)}</span>
                    </span>
                  ))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
