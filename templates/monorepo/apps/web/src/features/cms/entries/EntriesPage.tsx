import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import type { CmsPageSummary, CmsPostSummary } from '@starter/api-types';
import { ago, instantDate, PUBLISH_STATES, SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import type { Column, Filter, Source } from '@/components/records/types';
import { StateChip } from '../components/StateChip';
import { ENTRY_KINDS, type EntryKind } from './kinds';

type Row = CmsPageSummary | CmsPostSummary;

const sourceOf = (kind: EntryKind): Source<Row> =>
  kind === 'page'
    ? { list: api.cms.pages.list, remove: api.cms.pages.remove }
    : { list: api.cms.posts.list, remove: api.cms.posts.remove };

/** The site's pages, or its posts: search, a state, a language; write, open, delete. */
export function EntriesPage({ kind }: { kind: EntryKind }) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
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
          : r.translatedTo.map((l) => t(`cms.locales.${l}`)).join('، ') || '—',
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
        mark: (r) =>
          'featured' in r && r.featured && <Chip tone="amber">{t('cms.posts.featured')}</Chip>,
        note: (r) => (
          <>
            <bdi>{r.slug}</bdi>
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
      removeText={t(`cms.${k.words}.remove.text`)}
    />
  );
}
