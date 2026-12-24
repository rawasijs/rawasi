import { useId, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Field, Input, Textarea } from '@/components/Field';
import { Card, CardHeader } from '@/components/Layout';
import { OpenRecord, RecordPage, type ListLink } from '@/components/records/RecordPage';
import { showWrong, type PageForm } from '@/components/records/useRecord';
import { fieldError } from '@/lib/errors';
import { BlocksEditor } from '../components/BlocksEditor';
import { StateChip } from '../components/StateChip';
import { LinksOf } from '../links/LinksOf';
import { LeadsHere } from '../links/Sources';
import { EntryFields } from './EntryFields';
import { HistoryCard } from './HistoryCard';
import { ENTRY_KINDS, pathOf, type EntryKind } from './kinds';
import { LinksCard } from './LinksCard';
import { OpenAgain } from './OpenAgain';
import { PublishCard } from './PublishCard';
import { SeoFields } from './SeoFields';
import { useEntry, type Entry } from './useEntry';

export interface EntryEditorProps {
  kind: EntryKind;
  initial: Entry | null;
  /** The entry as it is now, after someone else's save. */
  reread: () => Promise<Entry | null>;
  back: ListLink;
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
  const { t } = useTranslation();
  const read = (id: string): Promise<Entry> =>
    kind === 'page' ? api.cms.pages.get(id) : api.cms.posts.get(id);
  return (
    <OpenRecord
      queryKey={k.key}
      read={read}
      back={{ to: k.base, label: t(`cms.${k.words}.title`) }}
    >
      {(entry, back) => (
        <Editor
          kind={kind}
          initial={entry ?? null}
          reread={() => (entry ? read(entry.id) : Promise.resolve(null))}
          back={back}
        />
      )}
    </OpenRecord>
  );
}

/**
 * A post, new or saved: its title, its blocks and how search shows it, beside its publishing,
 * settings, links and history.
 * A save sends the version it was opened at; someone else's save in between is a conflict to
 * reload, never overwritten.
 */
function EntryEditor({ kind, initial, reread, back }: EntryEditorProps) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const id = useId();
  const state = useEntry(kind, initial, reread);
  const { entry, draft, media, set, dirty, editable, save } = state;
  const form: PageForm = {
    id,
    dirty,
    busy: save.isPending,
    failure: save.error,
    undo: state.revert,
    submit: (e) => {
      e.preventDefault();
      if (editable) save.mutateAsync().catch(() => showWrong(id));
    },
    mend: state.conflict && <OpenAgain state={state} />,
  };

  return (
    <LinksOf locale={draft.locale} targets={entry?.links}>
      <RecordPage
        resource={`cms-${k.words}`}
        queryKey={k.key}
        also={[keys.cms.links]}
        row={entry ?? undefined}
        form={form}
        back={back}
        title={draft.title.trim() || t(`cms.${k.words}.newTitle`)}
        mark={entry && <StateChip state={entry.state} />}
        submit={t('cms.editor.create')}
        remove={
          entry
            ? {
                run: () =>
                  kind === 'page' ? api.cms.pages.remove(entry.id) : api.cms.posts.remove(entry.id),
                title: t(`cms.${k.words}.remove.title`, { name: entry.title }),
                text: t(`cms.${k.words}.remove.text`),
                note: <LeadsHere path={pathOf(kind, entry)} />,
              }
            : undefined
        }
        aside={
          <>
            <PublishCard kind={kind} entry={entry} dirty={dirty} onChange={state.load} />
            <Card className="flex flex-col gap-3.5 pb-4">
              <CardHeader title={t('cms.editor.settings')} />
              <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-3.5 px-4">
                <EntryFields kind={kind} state={state} />
              </fieldset>
            </Card>
            {entry && <LinksCard kind={kind} entry={entry} />}
            {entry && <HistoryCard kind={kind} entry={entry} onRestore={state.load} />}
          </>
        }
      >
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <Field label={t('cms.editor.title')} error={fieldError(save.error, 'title')}>
            {(p) => (
              <Input
                {...p}
                value={draft.title}
                placeholder={t('cms.editor.titlePlaceholder')}
                onChange={(e) => set({ title: e.target.value })}
                className="font-display text-xl leading-loose font-semibold"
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
        <Card className="flex flex-col gap-3.5 pb-5">
          <CardHeader title={t('cms.editor.seo')} />
          <fieldset disabled={!editable} className="min-w-0 px-4 sm:px-5">
            <SeoFields state={state} />
          </fieldset>
        </Card>
      </RecordPage>
    </LinksOf>
  );
}
