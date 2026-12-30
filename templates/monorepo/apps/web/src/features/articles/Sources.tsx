import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ArticlePlan, ArticleSource, CmsEntryOption } from '@starter/api-types';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { ConfirmDialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { Card } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { RowSwitch } from '@/components/Switch';
import { useToast } from '@/components/useToast';
import { planBody } from './plan';
import { SourceForm } from './SourceForm';

const LIMIT = 20;
const WHILE_READING_MS = 2000;

/** Where ideas come from: the site's own pages, then the links and topics the team added. */
export function Sources({ plan }: { plan: ArticlePlan }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ArticleSource | 'new' | null>(null);
  const [removing, setRemoving] = useState<ArticleSource | null>(null);
  const editable = can('cms-articles:update');
  const key = [...keys.articles, 'sources'];
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const q = useQuery({
    queryKey: [...key, page],
    queryFn: () => api.articles.sources({ page, limit: LIMIT }),
    refetchInterval: ({ state }) =>
      state.data?.data.some((s) => !s.lastReadAt) ? WHILE_READING_MS : false,
  });
  const change = useMutation({
    mutationFn: ({ id, isActive }: ArticleSource) =>
      api.articles.updateSource(id, { isActive: !isActive }),
    onSuccess: refresh,
  });
  const read = useMutation({ mutationFn: api.articles.readSource, onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (s: ArticleSource) => api.articles.removeSource(s.id),
    onSuccess: () => {
      void refresh();
      toast(t('common.remove.done'));
      setRemoving(null);
    },
  });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-72 text-muted">{t('articles.sources.about')}</p>
        {editable && (
          <Button icon="plus" onClick={() => setEditing('new')}>
            {t('articles.sources.add')}
          </Button>
        )}
      </div>
      <Pages plan={plan} editable={editable} />
      <FormError error={change.error ?? read.error} />
      <Card className="overflow-hidden" aria-label={t('articles.tabs.sources')}>
        {q.isPending ? (
          <Skeleton rows={3} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          <EmptyState icon="link">{t('articles.sources.empty')}</EmptyState>
        ) : (
          <>
            <ul className="divide-y divide-line-soft">
              {q.data.data.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                  <div className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
                    <span dir="auto" className="text-start font-semibold">
                      {s.name}
                    </span>
                    {s.url && (
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        dir="ltr"
                        className="truncate text-end text-[13px] text-brand"
                      >
                        {s.url}
                      </a>
                    )}
                    <Standing source={s} />
                  </div>
                  {editable && (
                    <span className="ms-auto flex items-center gap-1">
                      <IconButton
                        icon="edit"
                        className="border-0"
                        label={t('articles.sources.edit', { name: s.name })}
                        onClick={() => setEditing(s)}
                      />
                      <IconButton
                        icon="swap"
                        className="border-0"
                        label={`${t('articles.sources.read')}: ${s.name}`}
                        disabled={!s.lastReadAt || read.isPending}
                        onClick={() => read.mutate(s.id)}
                      />
                      <IconButton
                        icon="trash"
                        tone="danger"
                        className="border-0"
                        label={`${t('common.delete')} ${s.name}`}
                        onClick={() => {
                          remove.reset();
                          setRemoving(s);
                        }}
                      />
                      <RowSwitch
                        checked={s.isActive}
                        label={t('articles.sources.switch', { name: s.name })}
                        busy={change.isPending && change.variables.id === s.id}
                        onChange={() => change.mutate(s)}
                      />
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <Pagination page={page} limit={LIMIT} total={q.data.meta.total} onPage={setPage} />
          </>
        )}
      </Card>
      {editing && (
        <SourceForm
          source={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            void refresh();
            setEditing(null);
          }}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title={t('articles.sources.remove.title', { name: removing?.name ?? '' })}
        text={t('articles.sources.remove.text')}
        confirm={t('common.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

/** When it was read, what it had, and what is wrong with it, in plain words. */
function Standing({ source: s }: { source: ArticleSource }) {
  const { t } = useTranslation();
  if (!s.lastReadAt)
    return (
      <span role="status" className="text-[13px] text-muted">
        {t('articles.sources.reading')}
      </span>
    );
  return (
    <span className="text-[13px] text-muted">
      {s.problem ? (
        <span className={s.problem === 'NOTHING_NEW' ? '' : 'text-danger'}>
          {t(`articles.sources.problems.${s.problem}`)}
        </span>
      ) : (
        t('articles.sources.ideas', { count: s.ideas ?? 0 })
      )}
      {' · '}
      {t('articles.sources.readAt', { when: ago(s.lastReadAt) })}
    </span>
  );
}

/** The site's pages that give ideas, an article each: saved as each is added or taken off. */
function Pages({ plan, editable }: { plan: ArticlePlan; editable: boolean }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: async (change: (ids: string[]) => string[]) => {
      // Read again first: someone may have saved the plan meanwhile.
      const now = planBody(await api.articles.plan());
      return api.articles.savePlan({ ...now, pageIds: change(now.pageIds) });
    },
    onSuccess: (saved) => client.setQueryData([...keys.articles, 'plan'], saved),
  });
  return (
    <Card
      className="flex flex-col gap-3 p-4 sm:px-5"
      aria-label={t('articles.sources.pages.title')}
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="font-semibold">{t('articles.sources.pages.title')}</h2>
        <p className="text-[13px] text-muted">{t('articles.sources.pages.about')}</p>
      </div>
      {plan.pages.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {plan.pages.map((p) => (
            <li
              key={p.id}
              className="flex min-h-10 max-w-full items-center gap-1 rounded-full bg-sunken ps-3.5 pe-1"
            >
              <span dir="auto" className="truncate font-medium">
                {p.title}
              </span>
              {editable && (
                <button
                  type="button"
                  aria-label={t('articles.sources.pages.remove', { name: p.title })}
                  disabled={save.isPending}
                  onClick={() => save.mutate((ids) => ids.filter((id) => id !== p.id))}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line-soft"
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && can('cms-pages:view') && (
        <div className="max-w-md">
          <Combobox<CmsEntryOption>
            label={t('articles.sources.pages.add')}
            value={null}
            placeholder={t('articles.sources.pages.pick')}
            searchPlaceholder={t('articles.sources.pages.search')}
            onChange={(p) => save.mutate((ids) => [...new Set([...ids, p.id])])}
            fetchPage={(p) => api.cms.pages.lookup({ ...p, includeIds: p.includeIds?.join(',') })}
            getId={(p) => p.id}
            render={(p) => ({ primary: p.title, secondary: t(`cms.locales.${p.locale as 'ar'}`) })}
          />
        </div>
      )}
      <FormError error={save.error} />
    </Card>
  );
}
