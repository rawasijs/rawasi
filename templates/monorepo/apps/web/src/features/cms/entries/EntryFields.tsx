import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CmsCategoryOption, CmsEntryOption } from '@starter/api-types';
import { SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { Field, Input, Select, Textarea } from '@/components/Field';
import { fieldError } from '@/lib/errors';
import { ImageField } from '../components/MediaPicker';
import { TagsInput } from '../components/TagsInput';
import { ENTRY_KINDS, type EntryKind } from './kinds';
import type { EntryState } from './useEntry';

/** What an entry has beside its body: its address, its picture, what it translates. */
export function EntryFields({
  kind,
  state,
  withSummary = false,
}: {
  kind: EntryKind;
  state: EntryState;
  /** Where the summary has no place of its own (the page builder). */
  withSummary?: boolean;
}) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { entry, draft, set, save } = state;
  const otherLocale: 'ar' | 'en' = draft.locale === 'ar' ? 'en' : 'ar';
  return (
    <>
      {withSummary && (
        <Field
          label={`${t('cms.editor.summary')} ${t('common.optional')}`}
          hint={t('cms.editor.summaryHint')}
          error={fieldError(save.error, 'summary')}
        >
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              value={draft.summary}
              onChange={(e) => set({ summary: e.target.value })}
              readOnly={!state.editable}
            />
          )}
        </Field>
      )}
      {!entry && (
        <Field label={t('cms.language')}>
          {(p) => (
            <Select
              {...p}
              value={draft.locale}
              onChange={(e) =>
                set({
                  locale: e.target.value === 'en' ? 'en' : 'ar',
                  translationOf: null,
                  category: null,
                })
              }
            >
              {SITE_LOCALES.map((l) => (
                <option key={l} value={l}>
                  {t(`cms.locales.${l}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <Field
        label={t('cms.editor.slug')}
        hint={t('cms.slugHint')}
        error={fieldError(save.error, 'slug')}
      >
        {(p) => (
          <Input
            {...p}
            dir="auto"
            value={draft.slug}
            onChange={(e) => set({ slug: e.target.value })}
            readOnly={!state.editable}
          />
        )}
      </Field>
      {kind === 'post' && (
        <>
          <Combobox<CmsCategoryOption>
            label={t('cms.posts.category')}
            value={draft.category?.id ?? null}
            valueLabel={draft.category?.name}
            placeholder={t('cms.posts.categoryPlaceholder')}
            searchPlaceholder={t('cms.posts.categorySearch')}
            onChange={(c) => set({ category: { id: c.id, name: c.name } })}
            fetchPage={(p) =>
              api.cms.categories.lookup({
                ...p,
                locale: draft.locale,
                includeIds: p.includeIds?.join(','),
              })
            }
            getId={(c) => c.id}
            render={(c) => ({ primary: c.name })}
            error={fieldError(save.error, 'categoryId')}
          />
          {draft.category && state.editable && (
            <Button variant="ghost" className="self-start" onClick={() => set({ category: null })}>
              {t('cms.posts.categoryPlaceholder')}
            </Button>
          )}
          <TagsInput
            label={t('cms.posts.tags')}
            value={draft.tags}
            onChange={(tags) => set({ tags })}
            error={fieldError(save.error, 'tags')}
          />
          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              className="mt-1 size-4 accent-brand"
              checked={draft.featured}
              onChange={(e) => set({ featured: e.target.checked })}
            />
            <span className="flex flex-col">
              <span className="font-medium">{t('cms.posts.featuredLabel')}</span>
              <span className="text-[12.5px] text-faint">{t('cms.posts.featuredHint')}</span>
            </span>
          </label>
        </>
      )}
      <ImageField
        label={`${t('cms.editor.cover')} ${t('common.optional')}`}
        hint={t('cms.editor.coverHint')}
        value={draft.cover}
        onChange={(cover) => set({ cover })}
        error={fieldError(save.error, 'coverId')}
      />
      <Combobox<CmsEntryOption>
        label={t('cms.editor.translationOf')}
        value={draft.translationOf?.id ?? null}
        valueLabel={draft.translationOf?.title}
        placeholder={t('cms.editor.translationPlaceholder')}
        searchPlaceholder={t('cms.editor.translationSearch')}
        onChange={(o) => set({ translationOf: { id: o.id, title: o.title } })}
        fetchPage={(p) => {
          const query = { ...p, locale: otherLocale, includeIds: p.includeIds?.join(',') };
          return kind === 'page' ? api.cms.pages.lookup(query) : api.cms.posts.lookup(query);
        }}
        getId={(o) => o.id}
        render={(o) => ({ primary: o.title, secondary: t(`cms.locales.${o.locale}`) })}
        error={fieldError(save.error, 'translationOfId')}
      />
      <span className="-mt-2 text-[12.5px] text-faint">{t('cms.editor.translationHint')}</span>
      {draft.translationOf && state.editable && (
        <Button variant="ghost" className="self-start" onClick={() => set({ translationOf: null })}>
          {t('cms.editor.translationPlaceholder')}
        </Button>
      )}
      {entry && entry.translations.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium text-ink-2">{t('cms.editor.translations')}</span>
          <ul className="flex flex-col gap-1">
            {entry.translations.map((tr) => (
              <li key={tr.id}>
                <Link to={`${k.base}/${tr.id}`} className="text-brand">
                  {tr.title} ({t(`cms.locales.${tr.locale}`)})
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
