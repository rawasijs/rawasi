import { useMemo, useState } from 'react';
import { isHttpError } from '@rawasi/http';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type {
  CmsCategoryOption,
  CmsEntryOption,
  CmsPage,
  CmsPost,
  MediaRef,
} from '@starter/api-types';
import { SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { Field, Input, Select, Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { BlocksEditor } from '../components/BlocksEditor';
import { ImageField } from '../components/MediaPicker';
import { TagsInput } from '../components/TagsInput';
import { bodyOf, draftOf, EMPTY, type Draft } from './draft';
import { ENTRY_KINDS, type EntryKind } from './kinds';
import { HistoryCard } from './HistoryCard';
import { PublishCard } from './PublishCard';

type Entry = CmsPage | CmsPost;
type Locale = (typeof SITE_LOCALES)[number];

/**
 * A page or a post, new or saved: its title and blocks beside its publishing, settings and
 * history. A save sends the version it was opened at; someone else's save in between is a
 * conflict to reload, never overwritten.
 */
export function EntryEditorPage({ kind }: { kind: EntryKind }) {
  const k = ENTRY_KINDS[kind];
  const { id } = useParams();
  // Read once: a background refetch must never replace what is being typed.
  const q = useQuery({
    queryKey: [...k.key, id],
    queryFn: (): Promise<Entry> =>
      kind === 'page' ? api.cms.pages.get(id!) : api.cms.posts.get(id!),
    enabled: !!id,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  if (id && q.isPending) return <Skeleton rows={6} />;
  if (id && q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <EntryEditor
      key={id ?? 'new'}
      kind={kind}
      initial={id ? (q.data ?? null) : null}
      reread={async () => (await q.refetch()).data ?? null}
    />
  );
}

function EntryEditor({
  kind,
  initial,
  reread,
}: {
  kind: EntryKind;
  initial: Entry | null;
  reread: () => Promise<Entry | null>;
}) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [entry, setEntry] = useState<Entry | null>(initial);
  const [draft, setDraft] = useState<Draft>(() => (initial ? draftOf(initial) : EMPTY));
  const [media, setMedia] = useState<Record<string, MediaRef>>(() =>
    Object.fromEntries((initial?.media ?? []).map((x) => [x.id, x])),
  );
  const load = (e: Entry) => {
    setEntry(e);
    setDraft(draftOf(e));
    setMedia((m) => ({ ...m, ...Object.fromEntries(e.media.map((x) => [x.id, x])) }));
  };

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(entry ? draftOf(entry) : EMPTY),
    [draft, entry],
  );
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const editable = entry ? can(k.permission('update')) : can(k.permission('create'));

  const save = useMutation({
    mutationFn: async (): Promise<Entry> => {
      const body = bodyOf(kind, draft);
      if (!entry) {
        const created = { ...body, locale: draft.locale };
        return kind === 'page' ? api.cms.pages.create(created) : api.cms.posts.create(created);
      }
      const update = { ...body, version: entry.version };
      return kind === 'page'
        ? api.cms.pages.update(entry.id, update)
        : api.cms.posts.update(entry.id, update);
    },
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: k.key });
      toast(entry ? t('cms.editor.saved') : t('cms.editor.created'));
      load(saved);
      if (!entry) {
        client.setQueryData([...k.key, saved.id], saved);
        void navigate(`${k.base}/${saved.id}`, { replace: true });
      }
    },
  });
  const conflict = isHttpError(save.error) && save.error.code === 'CMS_EDIT_CONFLICT';
  const reload = async () => {
    save.reset();
    const fresh = await reread();
    if (fresh) load(fresh);
  };

  const otherLocale: Locale = draft.locale === 'ar' ? 'en' : 'ar';
  const title = draft.title.trim() || t(`cms.${k.words}.newTitle`);

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (editable) save.mutate();
      }}
    >
      <PageHeader
        eyebrow={
          <Link
            to={k.base}
            className="inline-flex items-center gap-1 text-faint no-underline hover:text-brand"
          >
            <Icon name="back" size={16} />
            {t('cms.editor.back')}
          </Link>
        }
        title={title}
        actions={
          editable && (
            <Button type="submit" icon="check" busy={save.isPending} disabled={!dirty && !!entry}>
              {entry ? t('cms.editor.save') : t('cms.editor.create')}
            </Button>
          )
        }
      />
      {save.error ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <FormError error={save.error} />
          </div>
          {conflict && (
            <Button variant="secondary" onClick={() => void reload()}>
              {t('cms.editor.reload')}
            </Button>
          )}
        </div>
      ) : null}
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <Card className="flex flex-col gap-4 p-[18px]">
            <Field label={t('cms.editor.title')} error={fieldError(save.error, 'title')}>
              {(p) => (
                <Input
                  {...p}
                  value={draft.title}
                  placeholder={t('cms.editor.titlePlaceholder')}
                  onChange={(e) => set({ title: e.target.value })}
                  className="font-display text-xl font-semibold"
                  readOnly={!editable}
                />
              )}
            </Field>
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
                  readOnly={!editable}
                />
              )}
            </Field>
          </Card>
          <section aria-label={t('cms.editor.body')} className="flex flex-col gap-3">
            <h2 className="font-display text-[16.5px] font-semibold">{t('cms.editor.body')}</h2>
            <BlocksEditor
              blocks={draft.blocks}
              onChange={(blocks) => set({ blocks })}
              media={media}
              onMedia={(m) => setMedia((x) => ({ ...x, [m.id]: m }))}
              error={save.error}
            />
          </section>
        </div>
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <PublishCard kind={kind} entry={entry} dirty={dirty} onChange={load} />
          <Card className="flex flex-col gap-3.5 pb-4">
            <CardHeader title={t('cms.editor.settings')} />
            <div className="flex flex-col gap-3.5 px-4">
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
                    readOnly={!editable}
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
                  {draft.category && editable && (
                    <Button
                      variant="ghost"
                      className="self-start"
                      onClick={() => set({ category: null })}
                    >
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
                      <span className="text-[12.5px] text-faint">
                        {t('cms.posts.featuredHint')}
                      </span>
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
                  return kind === 'page'
                    ? api.cms.pages.lookup(query)
                    : api.cms.posts.lookup(query);
                }}
                getId={(o) => o.id}
                render={(o) => ({ primary: o.title, secondary: t(`cms.locales.${o.locale}`) })}
                error={fieldError(save.error, 'translationOfId')}
              />
              <span className="-mt-2 text-[12.5px] text-faint">
                {t('cms.editor.translationHint')}
              </span>
              {draft.translationOf && editable && (
                <Button
                  variant="ghost"
                  className="self-start"
                  onClick={() => set({ translationOf: null })}
                >
                  {t('cms.editor.translationPlaceholder')}
                </Button>
              )}
              {entry && entry.translations.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium text-ink-2">
                    {t('cms.editor.translations')}
                  </span>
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
              <fieldset className="flex flex-col gap-3">
                <legend className="mb-1 text-[13px] font-semibold text-ink-2">
                  {t('cms.editor.seo')}
                </legend>
                <p className="text-[12.5px] text-faint">{t('cms.editor.seoHint')}</p>
                <Field label={t('cms.editor.seoTitle')} error={fieldError(save.error, 'seoTitle')}>
                  {(p) => (
                    <Input
                      {...p}
                      value={draft.seoTitle}
                      onChange={(e) => set({ seoTitle: e.target.value })}
                    />
                  )}
                </Field>
                <Field
                  label={t('cms.editor.seoDescription')}
                  error={fieldError(save.error, 'seoDescription')}
                >
                  {(p) => (
                    <Textarea
                      {...p}
                      rows={2}
                      value={draft.seoDescription}
                      onChange={(e) => set({ seoDescription: e.target.value })}
                    />
                  )}
                </Field>
              </fieldset>
            </div>
          </Card>
          {entry && <HistoryCard kind={kind} entry={entry} onRestore={load} />}
        </div>
      </div>
    </form>
  );
}
