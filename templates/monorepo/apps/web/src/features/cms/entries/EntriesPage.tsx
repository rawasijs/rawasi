import { useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { CmsPageSummary, CmsPostSummary } from '@starter/api-types';
import { ago, CONTENT_FILTERS, instantDate, SITE_LOCALES, toContentFilter } from '@starter/shared';
import { api } from '@/api/client';
import { ButtonLink, IconButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Icon } from '@/components/Icon';
import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { StateChip } from '../components/StateChip';
import { ENTRY_KINDS, type EntryKind } from './kinds';

type Row = CmsPageSummary | CmsPostSummary;
const FILTERS = ['state', 'locale'] as const;

/** The site's pages, or its posts: search, a state, a language, 20 a page; write, open, delete. */
export function EntriesPage({ kind }: { kind: EntryKind }) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const state = toContentFilter(list.filters.state?.[0]);
  const locale = SITE_LOCALES.find((l) => l === list.filters.locale?.[0]);
  const query = {
    page: list.page,
    limit: list.limit,
    search: list.search || undefined,
    ...(state === 'all' ? {} : { state }),
    ...(locale ? { locale } : {}),
  };
  const q = useQuery({
    queryKey: [...k.key, query],
    queryFn: (): Promise<{ data: Row[]; meta: { total: number } }> =>
      kind === 'page' ? api.cms.pages.list(query) : api.cms.posts.list(query),
    placeholderData: keepPreviousData,
  });
  const [removing, setRemoving] = useState<Row | null>(null);
  const remove = useMutation({
    mutationFn: (r: Row) =>
      kind === 'page' ? api.cms.pages.remove(r.id) : api.cms.posts.remove(r.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: k.key });
      toast(t(`cms.${k.words}.remove.done`));
      setRemoving(null);
    },
  });

  return (
    <>
      <PageHeader
        title={t(`cms.${k.words}.title`)}
        subtitle={t(`cms.${k.words}.subtitle`)}
        actions={
          can(k.permission('create')) && (
            <ButtonLink to={`${k.base}/new`} icon="plus">
              {t(`cms.${k.words}.add`)}
            </ButtonLink>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t(`cms.${k.words}.searchPlaceholder`)}
        />
        <FilterTabs
          label={t('cms.stateFilter')}
          value={state}
          options={CONTENT_FILTERS.map((s) => ({ value: s, label: t(`cms.states.${s}`) }))}
          onChange={(s) => list.setFilter('state', s === 'all' ? undefined : s)}
        />
        <FilterTabs
          label={t('cms.language')}
          value={locale ?? 'all'}
          options={[
            { value: 'all', label: t('cms.states.all') },
            ...SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) })),
          ]}
          onChange={(l) => list.setFilter('locale', l === 'all' ? undefined : l)}
        />
      </div>
      <Card className="min-w-0 overflow-hidden" aria-label={t(`cms.${k.words}.title`)}>
        {q.isPending ? (
          <Skeleton rows={6} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          <EmptyState>
            {list.activeFilterCount ? t(`cms.${k.words}.noMatch`) : t(`cms.${k.words}.empty`)}
          </EmptyState>
        ) : (
          <>
            <TableBox>
              <table className="t min-w-[720px]">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '40%' }}>
                      {kind === 'page' ? t('cms.pages.page') : t('cms.posts.post')}
                    </th>
                    <th scope="col" style={{ width: '18%' }}>
                      {t('cms.stateFilter')}
                    </th>
                    <th scope="col" style={{ width: '12%' }}>
                      {t('cms.language')}
                    </th>
                    <th scope="col" style={{ width: '18%' }}>
                      {kind === 'post' ? t('cms.posts.category') : t('cms.editor.translations')}
                    </th>
                    <th scope="col" style={{ width: '12%' }}>
                      <VisuallyHidden>{t('common.edit')}</VisuallyHidden>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {q.data.data.map((r) => (
                    <tr key={r.id}>
                      <th scope="row">
                        <span className="flex flex-col">
                          <Link
                            to={`${k.base}/${r.id}`}
                            className="flex items-center gap-2 font-semibold text-ink no-underline hover:text-brand"
                          >
                            {r.title}
                            {'featured' in r && r.featured && (
                              <Chip tone="amber">{t('cms.posts.featured')}</Chip>
                            )}
                          </Link>
                          <span className="text-[12.5px] font-normal text-faint">
                            <bdi>{r.slug}</bdi>
                            {' · '}
                            {r.updatedBy
                              ? t('cms.edited', { name: r.updatedBy.name, when: ago(r.updatedAt) })
                              : t('cms.editedAt', { when: ago(r.updatedAt) })}
                          </span>
                        </span>
                      </th>
                      <td>
                        <span className="flex flex-col items-start gap-1">
                          <StateChip state={r.state} />
                          {r.publishedAt && r.state !== 'draft' && (
                            <span className="text-[12.5px] text-faint">
                              {instantDate(r.publishedAt)}
                            </span>
                          )}
                        </span>
                      </td>
                      <td>{t(`cms.locales.${r.locale}`)}</td>
                      <td className="text-muted">
                        {'category' in r
                          ? (r.category?.name ?? '—')
                          : r.translatedTo.map((l) => t(`cms.locales.${l}`)).join('، ') || '—'}
                      </td>
                      <td>
                        <span className="flex justify-end gap-1.5">
                          {r.state === 'published' && (
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`${t('cms.viewOnSite')}: ${r.title}`}
                              title={t('cms.viewOnSite')}
                              className="inline-flex size-11 items-center justify-center rounded-[10px] border border-line-strong bg-surface text-ink-2 hover:bg-sunken"
                            >
                              <Icon name="external" size={18} />
                            </a>
                          )}
                          {can(k.permission('delete')) && (
                            <IconButton
                              icon="trash"
                              tone="danger"
                              label={`${t('common.delete')} ${r.title}`}
                              onClick={() => {
                                remove.reset();
                                setRemoving(r);
                              }}
                            />
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableBox>
            <Pagination
              page={list.page}
              limit={list.limit}
              total={q.data.meta.total}
              onPage={list.setPage}
            />
          </>
        )}
      </Card>
      <ConfirmDialog
        open={removing !== null}
        title={t(`cms.${k.words}.remove.title`, { name: removing?.title ?? '' })}
        text={t(`cms.${k.words}.remove.text`)}
        confirm={t(`cms.${k.words}.remove.confirm`)}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
