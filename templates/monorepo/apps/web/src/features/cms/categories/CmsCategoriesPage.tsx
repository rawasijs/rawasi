import { useTranslation } from 'react-i18next';
import { SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { RecordsPage } from '@/components/records/RecordsPage';

/** The blog's categories, per language: search, add, change, delete one that holds no post. */
export function CmsCategoriesPage() {
  const { t } = useTranslation();
  return (
    <RecordsPage
      resource="cms-categories"
      queryKey={keys.cms.categories}
      source={api.cms.categories}
      to="/cms/categories"
      title={t('cms.categories.title')}
      subtitle={t('cms.categories.subtitle')}
      add={t('cms.categories.add')}
      empty={t('cms.categories.empty')}
      icon="tag"
      searchPlaceholder={t('cms.categories.searchPlaceholder')}
      filters={[
        {
          kind: 'tabs',
          key: 'locale',
          label: t('cms.language'),
          options: SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) })),
        },
      ]}
      lead={{
        label: t('cms.categories.name'),
        title: (c) => c.name,
        note: (c) => <bdi>{c.slug}</bdi>,
      }}
      columns={[
        {
          key: 'locale',
          label: t('cms.language'),
          cell: (c) => t(`cms.locales.${c.locale}`),
        },
        {
          key: 'posts',
          label: t('nav.cmsPosts'),
          className: 'num text-muted',
          cell: (c) => t('cms.categories.posts', { count: c.postsCount }),
        },
      ]}
      siteLink={(c) => c.url}
      removable={(c) => c.postsCount === 0}
      removeText={t('cms.categories.remove.text')}
    />
  );
}
