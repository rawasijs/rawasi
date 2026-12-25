import { useTranslation } from 'react-i18next';
import type { Locale } from '@rawasi/shared';
import type { CmsCategory } from '@starter/api-types';
import { SITE_LOCALES, type FormErrors } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { ChoiceField, TextField } from '@/components/records/fields';
import {
  AboutCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';

interface Values {
  name: string;
  slug: string;
  description: string;
  locale: Locale;
}

const start = (c: CmsCategory | undefined): Values => ({
  name: c?.name ?? '',
  slug: c?.slug ?? '',
  description: c?.description ?? '',
  locale: c?.locale ?? 'ar',
});

/** What the API takes: the slug is made from the name when it is left empty. */
function check(v: Values) {
  const errors: FormErrors<Values> = {};
  if (!v.name.trim()) errors.name = 'common.required';
  const slug = v.slug.trim();
  const body = {
    name: v.name.trim(),
    ...(slug ? { slug } : {}),
    description: v.description.trim() || null,
    locale: v.locale,
  };
  return { body: errors.name ? null : body, errors };
}

/** One of the blog's categories: its name, its address, and what it holds. */
export function CmsCategoryPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.cms.categories}
      read={api.cms.categories.get}
      back={{ to: '/cms/categories', label: t('cms.categories.title') }}
    >
      {(category, back) => <CategoryRecord category={category} back={back} />}
    </OpenRecord>
  );
}

function CategoryRecord({ category, back }: { category: CmsCategory | undefined; back: ListLink }) {
  const { t } = useTranslation();
  const form = useRecord({
    row: category,
    start,
    check,
    create: api.cms.categories.create,
    // Its language is chosen once: the posts in it are written in it.
    update: (id, { locale: _, ...body }) => api.cms.categories.update(id, body),
    queryKey: keys.cms.categories,
  });
  return (
    <RecordPage
      resource="cms-categories"
      queryKey={keys.cms.categories}
      row={category}
      form={form}
      back={back}
      title={category?.name ?? t('cms.categories.add')}
      submit={t('cms.categories.submit')}
      again
      actions={
        category?.url && (
          <ButtonLink to={category.url} target="_blank" variant="secondary" icon="external">
            {t('cms.viewOnSite')}
          </ButtonLink>
        )
      }
      remove={
        category &&
        category.postsCount === 0 && {
          run: () => api.cms.categories.remove(category.id),
          title: t('cms.categories.remove.title', { name: category.name }),
          text: t('cms.categories.remove.text'),
          done: t('cms.categories.remove.done'),
        }
      }
      aside={
        category && (
          <AboutCard
            row={category}
            facts={[
              [t('cms.language'), t(`cms.locales.${category.locale}`)],
              [t('nav.cmsPosts'), t('cms.categories.posts', { count: category.postsCount })],
            ]}
          >
            {category.postsCount > 0 && (
              <ButtonLink
                to={`/cms/posts?categoryId=${category.id}`}
                variant="secondary"
                icon="post"
              >
                {t('cms.categories.openPosts')}
              </ButtonLink>
            )}
          </AboutCard>
        )
      }
    >
      <FormSection title={t('records.details')}>
        <TextField form={form} name="name" label={t('cms.categories.name')} maxLength={120} />
        <TextField
          form={form}
          name="slug"
          label={t('cms.categories.slug')}
          hint={t('cms.slugHint')}
          dir="auto"
        />
        {!category && (
          <ChoiceField
            form={form}
            name="locale"
            label={t('cms.language')}
            options={SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) }))}
          />
        )}
        <TextField
          form={form}
          name="description"
          label={t('cms.categories.description')}
          optional
          rows={3}
          wide
        />
      </FormSection>
    </RecordPage>
  );
}
