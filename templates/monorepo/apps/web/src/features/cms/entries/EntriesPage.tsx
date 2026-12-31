import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { CmsPageSummary, CmsPostSummary } from '@starter/api-types';
import { ago, COMMA, instantDate, PUBLISH_STATES, SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { IconButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import type { Column, Filter, Source } from '@/components/records/types';
import { useToast } from '@/components/useToast';
import { StateChip } from '../components/StateChip';
import { LeadsHere } from '../links/Sources';
import { ENTRY_KINDS, pathOf, refreshEntries, type EntryKind } from './kinds';

type Row = CmsPageSummary | CmsPostSummary;

const sourceOf = (kind: EntryKind): Source<Row> =>
  kind === 'page'
    ? {
        list: (query) =>
          api.cms.pages.list({
            ...query,
            // rawasi:feature marketing
            // The campaigns' pages have a list of their own, with what each brought.
            campaign: false,
            // rawasi:end marketing
          }),
        remove: api.cms.pages.remove,
      }
    : { list: api.cms.posts.list, remove: api.cms.posts.remove };

/** The site's pages, or its posts: search, a state, a language; write, open, copy a page, delete. */
export function EntriesPage({ kind }: { kind: EntryKind }) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const navigate = useNavigate();
  const client = useQueryClient();
  const copy = useMutation({
    mutationFn: (page: Row) => api.cms.pages.duplicate(page.id),
    onSuccess: (made) => {
      refreshEntries(client, 'page');
      toast(t('cms.pages.duplicated'));
      void navigate(`${k.base}/${made.id}`);
    },
    onError: () => toast(t('cms.pages.notDuplicated')),
  });
  const filters: Filter[] = [
    {
      kind: 'tabs',
      key: 'state',
      label: t('cms.stateFilter'),
      options: PUBLISH_STATES.map((s) => ({ value: s, label: t(`cms.states.${s}`) })),
    },
    {
      kind: 'tabs',
      key: 'locale',
      label: t('cms.language'),
      all: t('cms.allLanguages'),
      options: SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) })),
    },
  ];
  if (kind === 'post' && can('cms-categories:view'))
    filters.unshift({
      kind: 'lookup',
      key: 'categoryId',
      label: t('cms.posts.category'),
      all: t('cms.posts.allCategories'),
      resource: 'cms/categories',
    });
  const columns: Column<Row>[] = [
    {
      key: 'state',
      label: t('cms.stateFilter'),
      cell: (r) => (
        <span className="flex flex-col items-start gap-1">
          <StateChip state={r.state} />
          {r.publishedAt && r.state !== 'draft' && (
            <span className="text-[12.5px] text-faint">{instantDate(r.publishedAt)}</span>
          )}
        </span>
      ),
    },
    { key: 'locale', label: t('cms.language'), cell: (r) => t(`cms.locales.${r.locale}`) },
    {
      key: 'inside',
      label: kind === 'post' ? t('cms.posts.category') : t('cms.editor.translations'),
      className: 'text-muted',
      cell: (r) =>
        'category' in r
          ? (r.category?.name ?? '—')
          : r.translatedTo.map((l) => t(`cms.locales.${l}`)).join(COMMA) || '—',
    },
  ];
  return (
    <RecordsPage<Row>
      resource={`cms-${k.words}`}
      queryKey={k.key}
      source={sourceOf(kind)}
      to={k.base}
      title={t(`cms.${k.words}.title`)}
      subtitle={t(`cms.${k.words}.subtitle`)}
      add={t(`cms.${k.words}.add`)}
      empty={t(`cms.${k.words}.empty`)}
      icon={kind}
      searchPlaceholder={t(`cms.${k.words}.searchPlaceholder`)}
      filters={filters}
      lead={{
        label: kind === 'page' ? t('cms.pages.page') : t('cms.posts.post'),
        title: (r) => r.title,
        mark: (r) => (
          <>
            {'isHome' in r && r.isHome && <Chip tone="brand">{t('cms.pages.isHome')}</Chip>}
            {'featured' in r && r.featured && <Chip tone="amber">{t('cms.posts.featured')}</Chip>}
          </>
        ),
        note: (r) => (
          <>
            <bdi>{'folder' in r && r.folder ? `${r.folder}/${r.slug}` : r.slug}</bdi>
            {' · '}
            {r.updatedBy
              ? t('cms.edited', { name: r.updatedBy.name, when: ago(r.updatedAt) })
              : t('cms.editedAt', { when: ago(r.updatedAt) })}
          </>
        ),
        picture: (r) => ('cover' in r && r.cover?.url) || null,
      }}
      columns={columns}
      siteLink={(r) => (r.state === 'published' ? r.url : null)}
      extra={
        kind === 'page' && can('cms-pages:create')
          ? (r) => (
              <IconButton
                icon="copy"
                className="border-0 bg-transparent"
                label={t('cms.pages.duplicate', { name: r.title })}
                disabled={copy.isPending}
                onClick={() => copy.mutate(r)}
              />
            )
          : undefined
      }
      removeText={t(`cms.${k.words}.remove.text`)}
      removeNote={(r) => <LeadsHere path={pathOf(r)} />}
      also={[keys.cms.links]}
    />
  );
}
