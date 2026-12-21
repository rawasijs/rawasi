import type { ComponentType } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Field, Input, Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { fieldError } from '@/lib/errors';
import { BlocksEditor } from '../components/BlocksEditor';
import { EntryFields } from './EntryFields';
import { HistoryCard } from './HistoryCard';
import { ENTRY_KINDS, type EntryKind } from './kinds';
import { PublishCard } from './PublishCard';
import { SeoFields } from './SeoFields';
import { useEntry, type Entry } from './useEntry';

export interface EntryEditorProps {
  kind: EntryKind;
  initial: Entry | null;
  reread: () => Promise<Entry | null>;
}

/** Opens the entry the address names (or a new one) in its editor: a post to write, a page to build. */
export function EntryEditorPage({
  kind,
  editor: Editor = EntryEditor,
}: {
  kind: EntryKind;
  editor?: ComponentType<EntryEditorProps>;
}) {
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
    <Editor
      key={id ?? 'new'}
      kind={kind}
      initial={id ? (q.data ?? null) : null}
      reread={async () => (await q.refetch()).data ?? null}
    />
  );
}

/**
 * A post, new or saved: its title and blocks beside its publishing, settings and history. A save
 * sends the version it was opened at; someone else's save in between is a conflict to reload,
 * never overwritten.
 */
function EntryEditor({ kind, initial, reread }: EntryEditorProps) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const state = useEntry(kind, initial, reread);
  const { entry, draft, media, set, dirty, editable, save } = state;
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
          {state.conflict && (
            <Button variant="secondary" onClick={() => void state.reload()}>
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
              onMedia={state.addMedia}
              error={save.error}
            />
          </section>
        </div>
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <PublishCard kind={kind} entry={entry} dirty={dirty} onChange={state.load} />
          <Card className="flex flex-col gap-3.5 pb-4">
            <CardHeader title={t('cms.editor.settings')} />
            <div className="flex flex-col gap-3.5 px-4">
              <EntryFields kind={kind} state={state} />
            </div>
          </Card>
          <Card className="flex flex-col gap-3.5 pb-4">
            <CardHeader title={t('cms.editor.seo')} />
            <div className="px-4">
              <SeoFields state={state} />
            </div>
          </Card>
          {entry && <HistoryCard kind={kind} entry={entry} onRestore={state.load} />}
        </div>
      </div>
    </form>
  );
}
