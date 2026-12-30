import { useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import { isHttpError } from '@rawasi/http';
import type { SectionCatalog } from '@rawasi/cms';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { StudioAct, StudioMessage, StudioReply } from '@starter/shared';
import { api } from '@/api/client';
import { Icon } from '@/components/Icon';
import { LeaveGuard } from '@/components/LeaveGuard';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { Segments } from '../components/Choice';
import type { EntryEditorProps } from '../entries/EntryEditorPage';
import { refreshEntries } from '../entries/kinds';
import { OpenAgain } from '../entries/OpenAgain';
import { seoOf } from '../entries/seo';
import { useEntry } from '../entries/useEntry';
import { LinksOf } from '../links/LinksOf';
import { useShown } from '../shared-sections/useShown';
import { useSections, useSite } from '../useSite';
import { changePart, duplicatePart, insertPart, orderParts, removePart, setText } from './body';
import { BuilderBar } from './BuilderBar';
import { Library } from './Library';
import { PAGE_TABS, PANES, STARTS, type PageTab, type Pane, type Start } from './panes';
import { PageSettings } from './PageSettings';
import { partOf, type LibraryItem } from './parts';
import { ShareDialog } from './ShareDialog';
import { PartPanel } from './PartPanel';
import { PartsList } from './PartsList';
import { StudioFrame, type Device, type StudioHandle } from './StudioFrame';
import { useLibraryDrag } from './useLibraryDrag';
import { usePlaces } from './usePlaces';
import { useWorkbench } from './useWorkbench';
import { useSectionWords } from './words';
import { Workbench } from './Workbench';

const fieldsOf = (error: unknown) => (isHttpError(error) ? Object.keys(error.fieldErrors) : []);

/** The first part a save was refused for, or null. */
function refusedPart(error: unknown): number | null {
  for (const field of fieldsOf(error)) {
    const at = /^blocks\.(\d+)/.exec(field)?.[1];
    if (at) return Number(at);
  }
  return null;
}

/**
 * A page being built: the site itself, showing every change as it is made, and beside it one pane
 * of tools: the page's parts and the chosen one's settings, the library, the page's own settings.
 * Parts are dragged in the list, or from the library onto the page; a text is typed over on the
 * page. The page may take the whole window, the tools put away. Nothing is on the site before a
 * save.
 */
export function PageBuilder({ kind, initial, reread, back }: EntryEditorProps) {
  const { t } = useTranslation();
  const words = useSectionWords();
  const toast = useToast();
  const { can } = useCan();
  const [params] = useSearchParams();
  const client = useQueryClient();
  const state = useEntry(kind, initial, reread);
  const { entry, draft, body, media, setBody, dirty, editable, save } = state;
  const sections = useSections();
  const site = useSite(draft.locale).data;
  const [chosen, setChosen] = useState<{ key: string; scroll: boolean } | null>(null);
  // A new page starts with its settings: its address and language come first.
  const [pane, setPane] = useState<Pane>(() => (params.has('tab') || !initial ? 'page' : 'parts'));
  const [pageTab, setPageTab] = useState<PageTab>(
    () => PAGE_TABS.find((x) => x === params.get('tab')) ?? 'page',
  );
  const [device, setDevice] = useState<Device>(() =>
    window.innerWidth < 1024 ? 'phone' : 'desktop',
  );
  const bench = useWorkbench(() => setChosen(null));
  const studio = useRef<StudioHandle | null>(null);

  const found = chosen ? body.keys.indexOf(chosen.key) : -1;
  const at = found >= 0 ? found : null;
  const part = at === null ? undefined : body.blocks[at];
  const { places, anchorOf } = usePlaces(body, at, setBody);
  const catalog = useMemo<SectionCatalog | undefined>(
    () => sections.data && Object.fromEntries(sections.data.sections.map((s) => [s.type, s])),
    [sections.data],
  );
  const shown = useShown(draft.blocks, catalog, draft.locale);
  /** The part being made a shared one. */
  const [sharing, setSharing] = useState<string | null>(null);
  const sharingAt = sharing === null ? -1 : body.keys.indexOf(sharing);
  const toShare = body.blocks[sharingAt];
  /** The tools in sight, on what is asked for. */
  const show = (next: Pane) => {
    setPane(next);
    bench.showTools();
  };
  const choose = (index: number | null, scroll = true) => {
    const key = index === null ? undefined : body.keys[index];
    setChosen(key ? { key, scroll } : null);
    if (key) setPane('parts');
  };
  const openPage = (tab: PageTab) => {
    setPageTab(tab);
    show('page');
  };

  /** Adds a part and chooses it: after the chosen one unless told where. */
  const add = (item: LibraryItem, where?: number) => {
    const to = where ?? (at === null ? body.blocks.length : at + 1);
    const next = insertPart(body, to, partOf(item));
    setBody(() => next);
    setChosen({ key: next.keys[to]!, scroll: true });
    show('parts');
  };
  const start = (name: Start) => {
    const list = STARTS[name].flatMap(
      (type) => sections.data?.sections.find((s) => s.type === type) ?? [],
    );
    setBody(() => list.reduce((b, section, i) => insertPart(b, i, partOf({ section })), body));
  };

  /** Opens what a save was refused for: the part, or the page's settings that hold the field. */
  const showRefused = (error: unknown) => {
    const refused = refusedPart(error);
    const own = fieldsOf(error).filter((f) => f !== 'title');
    if (refused !== null) {
      choose(refused);
      show('parts');
    } else if (own.length > 0) openPage(own.some((f) => f.startsWith('seo')) ? 'seo' : 'page');
  };
  const trySave = () => {
    if (!editable || save.isPending) return;
    save.mutateAsync().catch(showRefused);
  };
  const publish = useMutation({
    mutationFn: async () => {
      const saved = dirty || !entry ? await save.mutateAsync() : entry;
      return kind === 'page'
        ? api.cms.pages.publish(saved.id, {})
        : api.cms.posts.publish(saved.id, {});
    },
    onSuccess: (saved) => {
      refreshEntries(client, kind);
      state.load(saved);
      toast(t('cms.editor.publish.published'));
    },
    onError: showRefused,
  });

  /** What the toolbar on a part (in the list, on the page) does to it. */
  const act = (index: number, what: StudioAct) => {
    if (what === 'settings') {
      choose(index, false);
      show('parts');
      return;
    }
    const block = body.blocks[index];
    if (!editable || !block) return;
    if (what === 'remove') {
      setBody((b) => removePart(b, index));
      setChosen(null);
    } else if (what === 'hide' && block.type === 'section')
      setBody((b) =>
        changePart(b, index, { ...block, style: { ...block.style, hidden: !block.style.hidden } }),
      );
    else if (what === 'duplicate') {
      const next = duplicatePart(body, index);
      setBody(() => next);
      setChosen({ key: next.keys[index + 1]!, scroll: true });
    } else if (what === 'up' || what === 'down') {
      const to = index + (what === 'up' ? -1 : 1);
      if (to < 0 || to >= body.keys.length) return;
      const keys = [...body.keys];
      [keys[index], keys[to]] = [keys[to]!, keys[index]!];
      setBody((b) => orderParts(b, keys));
      setChosen({ key: body.keys[index]!, scroll: true });
    }
  };

  /** What the keys do, wherever the person is: here, or on the page in the frame. */
  const press = { save: trySave, undo: state.undo, redo: state.redo };
  const onReply = (reply: StudioReply) => {
    if (reply.kind === 'select') choose(reply.index, false);
    if (reply.kind === 'edit' && editable)
      setBody((b) => setText(b, reply.path, reply.text), reply.path);
    if (reply.kind === 'key') {
      if (reply.key === 'close') bench.close();
      else if (reply.key !== 'find') press[reply.key]();
    }
    if (reply.kind === 'act') act(reply.index, reply.act);
  };
  const keys = useRef(press);
  useEffect(() => {
    keys.current = press;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      // By the key's place: an Arabic keyboard writes other letters there.
      const act = { KeyS: 'save', KeyZ: e.shiftKey ? 'redo' : 'undo', KeyY: 'redo' }[e.code];
      if (!act) return;
      e.preventDefault();
      keys.current[act as keyof typeof press]();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const drag = useLibraryDrag(studio, body.blocks.length, add);
  const messages = useMemo<StudioMessage[]>(
    () => [
      {
        kind: 'draft',
        draft: {
          title: draft.title,
          summary: draft.summary || null,
          blocks: shown.blocks,
          media: [...Object.values(media), ...shown.media],
          forms: shown.forms,
          fixed: shown.fixed,
          frame: draft.frame,
        },
      },
      { kind: 'select', index: at, scroll: chosen?.scroll ?? false, settings: bench.alone },
      { kind: 'drop', index: drag.drop },
    ],
    [
      draft.title,
      draft.summary,
      shown,
      draft.frame,
      media,
      at,
      chosen?.scroll,
      bench.alone,
      drag.drop,
    ],
  );

  const translated = Boolean(draft.translationOf) || (entry?.translations.length ?? 0) > 0;
  const { score } = seoOf(draft, site, media, translated, catalog);
  const error = save.error ?? publish.error;

  if (sections.isPending) return <Skeleton rows={6} />;
  if (sections.isError)
    return <ErrorState error={sections.error} onRetry={() => void sections.refetch()} />;

  return (
    <DndContext {...drag.context}>
      <Workbench
        bench={bench}
        device={device}
        label={t('cms.builder.tools')}
        bar={
          <>
            <BuilderBar
              kind={kind}
              state={state}
              back={back}
              bench={bench}
              device={device}
              onDevice={setDevice}
              score={score}
              onScore={() => openPage('seo')}
              onSave={trySave}
              onPublish={() => publish.mutate()}
              publishing={publish.isPending}
            />
            {error ? (
              <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2">
                <div className="min-w-0 flex-1">
                  <FormError error={error} />
                </div>
                {state.conflict && <OpenAgain state={state} />}
              </div>
            ) : null}
          </>
        }
        tools={
          <LinksOf locale={draft.locale} targets={entry?.links} places={places} anchorOf={anchorOf}>
            <div className="border-b border-line-soft p-3">
              <Segments
                label={t('cms.builder.tools')}
                value={pane}
                onChange={(next) => {
                  // From a part's settings, back to the list of them.
                  if (next === 'parts') setChosen(null);
                  setPane(next);
                }}
                wide
                options={PANES.filter((value) => editable || value !== 'library').map((value) => ({
                  value,
                  label: t(`cms.builder.panes.${value}`),
                }))}
              />
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3 pb-6 sm:p-4">
              {pane === 'library' ? (
                <Library
                  sections={sections.data.sections}
                  after={part && words.part(part)}
                  onAdd={(item) => add(item)}
                />
              ) : pane === 'page' ? (
                <PageSettings
                  kind={kind}
                  state={state}
                  catalog={catalog}
                  tab={pageTab}
                  onTab={setPageTab}
                />
              ) : part && at !== null ? (
                <PartPanel
                  key={chosen!.key}
                  block={part}
                  index={at}
                  phone={device === 'phone'}
                  definition={
                    part.type === 'section'
                      ? sections.data.sections.find((s) => s.type === part.section)
                      : undefined
                  }
                  onChange={(b, about) => setBody((x) => changePart(x, at, b), about)}
                  onDuplicate={() => act(at, 'duplicate')}
                  onRemove={() => act(at, 'remove')}
                  onShare={
                    editable && can('cms-shared-sections:create')
                      ? () => setSharing(chosen!.key)
                      : undefined
                  }
                  onClose={() => setChosen(null)}
                  media={media}
                  onMedia={state.addMedia}
                  error={save.error}
                />
              ) : (
                <nav aria-label={t('cms.builder.parts')}>
                  <PartsList
                    body={body}
                    sharedNames={shown.names}
                    editable={editable}
                    onChoose={choose}
                    onHide={(i) => act(i, 'hide')}
                    onOrder={(order) => setBody((b) => orderParts(b, order))}
                    onAdd={() => setPane('library')}
                    onStart={start}
                  />
                </nav>
              )}
            </div>
          </LinksOf>
        }
      >
        <StudioFrame
          siteUrl={sections.data.siteUrl}
          locale={draft.locale}
          device={device}
          bare={bench.full}
          messages={messages}
          onReply={onReply}
          ref={studio}
          covered={drag.dragged !== null}
        />
      </Workbench>
      <DragOverlay dropAnimation={null}>
        {drag.dragged && (
          <span className="flex min-h-11 items-center gap-2 rounded-[10px] bg-brand px-3 font-semibold text-on-brand shadow-lg">
            <Icon name={drag.dragged.icon} size={18} />
            {drag.dragged.name}
          </span>
        )}
      </DragOverlay>
      <ShareDialog
        block={toShare?.type === 'section' ? toShare : undefined}
        locale={draft.locale}
        onShared={(b) => {
          setBody((x) => changePart(x, sharingAt, b));
          setSharing(null);
        }}
        onClose={() => setSharing(null)}
      />
      <LeaveGuard dirty={dirty} busy={save.isPending} />
    </DndContext>
  );
}
