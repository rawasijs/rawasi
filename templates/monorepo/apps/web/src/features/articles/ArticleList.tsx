import { useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { Article, ArticleState } from '@starter/api-types';
import { ago, type Tone } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useOrigin } from './useOrigin';

const STATES = ['waiting', 'writing', 'published', 'rejected', 'failed'] as const;
const FILTERS = ['state'] as const;
/** While one is being written, the list looks again by itself. */
export const WHILE_WRITING_MS = 5000;

const TONES: Record<ArticleState, Tone> = {
  waiting: 'amber',
  writing: 'stone',
  published: 'brand',
  rejected: 'plain',
  failed: 'danger',
};

export function ArticleStateChip({ state }: { state: ArticleState }) {
  const { t } = useTranslation();
  return <Chip tone={TONES[state]}>{t(`articles.states.${state}`)}</Chip>;
}

/** What the model wrote, the newest first; each opens whole, to be decided on. */
export function ArticleList() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const state = STATES.find((s) => s === list.filters.state?.[0]);
  const query = {
    page: list.page,
    limit: list.limit,
    search: list.search || undefined,
    ...(state ? { state } : {}),
  };
  const q = useQuery({
    queryKey: [...keys.articles, 'list', query],
    queryFn: () => api.articles.list(query),
    placeholderData: keepPreviousData,
    refetchInterval: ({ state: s }) =>
      s.data?.data.some((a) => a.state === 'writing') ? WHILE_WRITING_MS : false,
  });
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('articles.list.search')}
        />
        <FilterTabs
          label={t('articles.list.filter')}
          value={state ?? 'all'}
          options={(['all', ...STATES] as const).map((value) => ({
            value,
            label: t(`articles.states.${value}`),
          }))}
          onChange={(v) => list.setFilter('state', v === 'all' ? undefined : v)}
        />
      </div>
      <Card className="overflow-hidden" aria-label={t('articles.tabs.list')}>
        {q.isPending ? (
          <Skeleton rows={6} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          <EmptyState icon="post">
            {t(state || list.search ? 'articles.list.noMatch' : 'articles.list.empty')}
          </EmptyState>
        ) : (
          <>
            <ul className="divide-y divide-line-soft">
              {q.data.data.map((a) => (
                <Row key={a.id} article={a} />
              ))}
            </ul>
            <Pagination
              page={list.page}
              limit={list.limit}
              total={q.data.meta.total}
              onPage={list.setPage}
            />
          </>
        )}
      </Card>
    </>
  );
}

function Row({ article: a }: { article: Article }) {
  const { t } = useTranslation();
  const origin = useOrigin(a);
  return (
    <li>
      <Link
        to={`/cms/articles/${a.id}`}
        className="flex w-full flex-wrap items-start justify-between gap-x-4 gap-y-1.5 px-4 py-3 text-ink no-underline hover:bg-sunken"
      >
        <span className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
          <span dir="auto" className="line-clamp-2 text-start font-semibold">
            {a.title ?? t('articles.list.untitled')}
          </span>
          <span className="text-[13px] text-muted">
            {[origin, ago(a.askedAt)].filter(Boolean).join(' · ')}
          </span>
          {a.problem && (
            <span className="text-[13px] text-danger">{t(`articles.problems.${a.problem}`)}</span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {a.state === 'waiting' && a.issues.length > 0 && (
            <Chip>{t('articles.issues.count', { count: a.issues.length })}</Chip>
          )}
          <ArticleStateChip state={a.state} />
        </span>
      </Link>
    </li>
  );
}
