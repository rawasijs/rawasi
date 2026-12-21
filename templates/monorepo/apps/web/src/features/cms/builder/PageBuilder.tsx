import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { isHttpError } from '@rawasi/http';
import { useCan } from '@rawasi/react-hooks';
import { seoLevel, type SectionCatalog } from '@rawasi/cms';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type { StudioMessage, StudioReply } from '@starter/shared';
import { api } from '@/api/client';
import { Button, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Icon, type IconName } from '@/components/Icon';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { SortableList } from '@/components/Sortable';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { Segments, TabsLine } from '../components/Choice';
import { EntryFields } from '../entries/EntryFields';
import type { EntryEditorProps } from '../entries/EntryEditorPage';
import { HistoryCard } from '../entries/HistoryCard';
import { ENTRY_KINDS } from '../entries/kinds';
import { PublishCard } from '../entries/PublishCard';
import { seoOf } from '../entries/seo';
import { SeoFields } from '../entries/SeoFields';
import { useEntry } from '../entries/useEntry';
import { useSections, useSite } from '../useSite';
import {
  changePart,
  duplicatePart,
  insertPart,
  landingOf,
  orderParts,
  removePart,
  setText,
} from './body';
import { Library } from './Library';
import { partOf, type LibraryItem } from './parts';
import { PartPanel } from './PartPanel';
import { StudioFrame, type Device, type StudioHandle } from './StudioFrame';
import { gistOf, partIcon, useSectionWords } from './words';

/** Ready beginnings for an empty page: the sections, in an order that tells a story. */
const STARTS = {
  landing: ['film', 'numbers', 'cards', 'steps', 'questions', 'action'],
  about: ['split', 'numbers', 'logos', 'action'],
} as const;
const TONES = { good: 'text-brand', warn: 'text-amber', bad: 'text-danger' } as const;
const PAGE_TABS = ['page', 'seo', 'publish'] as const;
/** On a phone, one of the three at a time. */
const VIEWS = ['parts', 'preview', 'settings'] as const;
type View = (typeof VIEWS)[number];

const EDGE = 70;
const SCROLL = 18;

interface Dragged {
  item: LibraryItem;
  name: string;
  icon: IconName;
}

/** The first part a save was refused for, or null. */
function refusedPart(error: unknown): number | null {
  if (!isHttpError(error)) return null;
  for (const field of Object.keys(error.fieldErrors)) {
    const at = /^blocks\.(\d+)/.exec(field)?.[1];
    if (at) return Number(at);
  }
  return null;
}

/**
 * A page being built: its parts in a list, the site itself in the middle showing every change as
 * it is made, and what is chosen beside it. Parts are dragged in the list, or from the library onto
 * the page; a text is typed over on the page. Nothing is on the site before a save.
 */
export function PageBuilder({ kind, initial, reread }: EntryEditorProps) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
  const words = useSectionWords();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const client = useQueryClient();
  const state = useEntry(kind, initial, reread);
  const { entry, draft, body, media, set, setBody, dirty, editable, save } = state;
  const sections = useSections();
  const site = useSite(draft.locale).data;
  const [chosen, setChosen] = useState<{ key: string; scroll: boolean } | null>(null);
  const [view, setView] = useState<View>(() => (params.has('tab') ? 'settings' : 'parts'));
  const [adding, setAdding] = useState(false);
  const [device, setDevice] = useState<Device>(() =>
    window.innerWidth < 1024 ? 'phone' : 'desktop',
  );
  // A new page starts with its settings: its address and language come first.
  const [pageOpen, setPageOpen] = useState(() => params.has('tab') || !initial);
  const [pageTab, setPageTab] = useState<(typeof PAGE_TABS)[number]>(
    () => PAGE_TABS.find((x) => x === params.get('tab')) ?? 'page',
  );
  const [leaving, setLeaving] = useState(false);
  const studio = useRef<StudioHandle | null>(null);

  const found = chosen ? body.keys.indexOf(chosen.key) : -1;
  const at = found >= 0 ? found : null;
  const part = at === null ? undefined : body.blocks[at];
  const catalog = useMemo<SectionCatalog | undefined>(
    () => sections.data && Object.fromEntries(sections.data.sections.map((s) => [s.type, s])),
    [sections.data],
  );
  const choose = (index: number | null, scroll = true) => {
    const key = index === null ? undefined : body.keys[index];
    setChosen(key ? { key, scroll } : null);
    if (key) setView((v) => (v === 'parts' ? 'settings' : v));
  };

  /** Adds a part and chooses it: after the chosen one unless told where. */
  const add = (item: LibraryItem, where?: number) => {
    const to = where ?? (at === null ? body.blocks.length : at + 1);
    const next = insertPart(body, to, partOf(item));
    setBody(() => next);
    setChosen({ key: next.keys[to]!, scroll: true });
    setAdding(false);
    setView('settings');
  };
  const start = (name: keyof typeof STARTS) => {
    const list = STARTS[name].flatMap(
      (type) => sections.data?.sections.find((s) => s.type === type) ?? [],
    );
    setBody(() => list.reduce((b, section, i) => insertPart(b, i, partOf({ section })), body));
  };

  const trySave = () => {
    if (!editable || save.isPending) return;
    save.mutateAsync().catch((error: unknown) => {
      const refused = refusedPart(error);
      if (refused !== null) choose(refused);
      else setChosen(null);
    });
  };
  const publish = useMutation({
    mutationFn: async () => {
      const saved = dirty || !entry ? await save.mutateAsync() : entry;
      return kind === 'page'
        ? api.cms.pages.publish(saved.id, {})
        : api.cms.posts.publish(saved.id, {});
    },
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: k.key });
      state.load(saved);
      toast(t('cms.editor.publish.published'));
    },
    onError: (error) => {
      const refused = refusedPart(error);
      if (refused !== null) choose(refused);
    },
  });

  /** What the toolbar on a part (in the list, on the page) does to it. */
  const act = (index: number, what: 'remove' | 'hide' | 'duplicate' | 'up' | 'down') => {
    if (!editable) return;
    const block = body.blocks[index];
    if (!block) return;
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
  const translation = entry?.translations[0];
  const openTranslation = (id: string) => {
    if (dirty) setLeaving(true);
    else void navigate(`${k.base}/${id}`);
  };

  const onReply = (reply: StudioReply) => {
    if (reply.kind === 'select') choose(reply.index, false);
    if (reply.kind === 'edit' && editable)
      setBody((b) => setText(b, reply.path, reply.text), reply.path);
    if (reply.kind === 'key' && reply.key === 'save') trySave();
    if (reply.kind === 'act') act(reply.index, reply.act);
  };

  const keys = useRef({ save: trySave, undo: state.undo, redo: state.redo });
  useEffect(() => {
    keys.current = { save: trySave, undo: state.undo, redo: state.redo };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      // By the key's place: an Arabic keyboard writes other letters there.
      const act = { KeyS: 'save', KeyZ: e.shiftKey ? 'redo' : 'undo', KeyY: 'redo' }[e.code];
      if (!act) return;
      e.preventDefault();
      keys.current[act as 'save' | 'undo' | 'redo']();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stay);
    return () => window.removeEventListener('beforeunload', stay);
  }, [dirty]);

  // A part dragged from the library: where it would land, and the page moving under it at an edge.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );
  const [dragged, setDragged] = useState<Dragged | null>(null);
  const [drop, setDrop] = useState<number | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const count = body.blocks.length;
  const landing = () => {
    const p = pointer.current;
    const place = p && studio.current?.placeAt(p.x, p.y);
    return place ? landingOf(place.places, place.y, count) : null;
  };
  useEffect(() => {
    if (!dragged) return;
    const timer = setInterval(() => {
      const p = pointer.current;
      const place = p && studio.current?.placeAt(p.x, p.y);
      if (!place) return;
      const by = place.y < EDGE ? -SCROLL : place.y > place.height - EDGE ? SCROLL : 0;
      if (!by) return;
      studio.current?.send({ kind: 'scroll', by });
      setDrop(landingOf(place.places, place.y, count));
    }, 16);
    return () => clearInterval(timer);
  }, [dragged, count]);
  const onDragStart = ({ active }: DragStartEvent) => {
    setDragged(active.data.current as Dragged);
  };
  const onDragMove = ({ activatorEvent, delta }: DragMoveEvent) => {
    const from = activatorEvent as Partial<PointerEvent>;
    pointer.current = { x: (from.clientX ?? 0) + delta.x, y: (from.clientY ?? 0) + delta.y };
    setDrop(landing());
  };
  const endDrag = (land: boolean) => {
    const to = landing();
    if (land && dragged && to !== null) add(dragged.item, to);
    pointer.current = null;
    setDragged(null);
    setDrop(null);
  };

  const messages = useMemo<StudioMessage[]>(
    () => [
      {
        kind: 'draft',
        draft: {
          title: draft.title,
          summary: draft.summary || null,
          blocks: draft.blocks,
          media: Object.values(media),
        },
      },
      { kind: 'select', index: at, scroll: chosen?.scroll ?? false },
      { kind: 'drop', index: drop },
    ],
    [draft.title, draft.summary, draft.blocks, media, at, chosen?.scroll, drop],
  );

  const translated = Boolean(draft.translationOf) || (entry?.translations.length ?? 0) > 0;
  const { score } = seoOf(draft, site, media, translated, catalog);
  const live = entry?.state === 'published';
  const error = save.error ?? publish.error;
  const leave = () => (dirty ? setLeaving(true) : void navigate(k.base));
  const pane = (name: View) => (view === name ? 'flex' : 'hidden lg:flex');

  if (sections.isPending) return <Skeleton rows={6} />;
  if (sections.isError)
    return <ErrorState error={sections.error} onRetry={() => void sections.refetch()} />;

  const rows = body.keys.map((id, i) => ({ id, block: body.blocks[i]!, i }));
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-ground">
      <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-line bg-surface px-2 py-1.5 sm:px-3.5">
        <IconButton icon="back" label={t('cms.editor.back')} onClick={leave} className="border-0" />
        <div className="flex min-w-0 flex-[1_1_180px] flex-col">
          <input
            aria-label={t('cms.editor.title')}
            placeholder={t('cms.editor.titlePlaceholder')}
            aria-invalid={fieldError(save.error, 'title') ? true : undefined}
            value={draft.title}
            readOnly={!editable}
            onChange={(e) => set({ title: e.target.value })}
            className="min-w-0 rounded-md bg-transparent px-1 font-display text-[17px] leading-tight font-semibold hover:bg-sunken focus:bg-sunken aria-invalid:outline aria-invalid:outline-danger"
          />
          <span role="status" className="truncate px-1 text-[12.5px] text-muted">
            {entry ? t(`cms.states.${entry.state}`) : t('cms.builder.newPage')}
            {' · '}
            {dirty ? t('cms.builder.unsaved') : t('cms.builder.allSaved')}
          </span>
        </div>
        <span className="flex items-center">
          <IconButton
            icon="undo"
            label={t('cms.builder.undo')}
            disabled={!state.canUndo}
            onClick={state.undo}
            className="border-0 disabled:opacity-35"
          />
          <IconButton
            icon="redo"
            label={t('cms.builder.redo')}
            disabled={!state.canRedo}
            onClick={state.redo}
            className="border-0 disabled:opacity-35"
          />
        </span>
        <Segments
          label={t('cms.builder.device')}
          value={device}
          onChange={setDevice}
          options={(['desktop', 'phone'] as const).map((d) => ({
            value: d,
            label: t(`cms.builder.devices.${d}`),
            icon: d === 'phone' ? ('mobile' as const) : ('desktop' as const),
            iconOnly: true,
          }))}
        />
        <Segments
          label={t('cms.builder.language')}
          value={draft.locale}
          onChange={() => translation && openTranslation(translation.id)}
          options={(['ar', 'en'] as const).map((l) => ({
            value: l,
            label: t(`cms.builder.locales.${l}`),
            title:
              l === draft.locale
                ? t(`cms.locales.${l}`)
                : translation
                  ? t('cms.builder.openTranslation', { title: translation.title })
                  : t('cms.builder.noTranslation'),
            disabled: l !== draft.locale && !translation,
          }))}
        />
        <button
          type="button"
          title={t('cms.seo.title')}
          onClick={() => {
            setChosen(null);
            setPageTab('seo');
            setPageOpen(true);
            setView('settings');
          }}
          className={`flex min-h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-[14px] font-bold hover:bg-sunken ${TONES[seoLevel(score)]}`}
        >
          <span dir="ltr" className="num">
            SEO {score}
          </span>
          <Icon name="globe" size={18} />
        </button>
        {editable && (
          <span className="ms-auto flex items-center gap-2">
            {entry && live ? (
              <Button busy={save.isPending} disabled={!dirty} onClick={trySave}>
                {t('cms.builder.saveLive')}
              </Button>
            ) : (
              <>
                <Button
                  variant={entry ? 'ghost' : 'primary'}
                  busy={save.isPending}
                  disabled={!dirty && !!entry}
                  onClick={trySave}
                >
                  {entry ? t('cms.editor.save') : t('cms.editor.create')}
                </Button>
                {entry && can(k.permission('publish')) && (
                  <Button busy={publish.isPending} onClick={() => publish.mutate()}>
                    {t('cms.builder.publish')}
                  </Button>
                )}
              </>
            )}
          </span>
        )}
      </header>
      {error ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2">
          <div className="min-w-0 flex-1">
            <FormError error={error} />
          </div>
          {state.conflict && (
            <Button variant="secondary" onClick={() => void state.reload()}>
              {t('cms.editor.reload')}
            </Button>
          )}
        </div>
      ) : null}
      <DndContext
        sensors={sensors}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={() => endDrag(true)}
        onDragCancel={() => endDrag(false)}
      >
        <div className="flex min-h-0 flex-1">
          <nav
            aria-label={t('cms.builder.parts')}
            className={`${pane('parts')} w-full shrink-0 flex-col border-e border-line bg-surface lg:w-[286px]`}
          >
            <div className="px-3 pt-3 pb-2">
              <Segments
                label={t('cms.builder.parts')}
                value={adding ? 'library' : 'parts'}
                onChange={(v) => setAdding(v === 'library')}
                wide
                options={[
                  { value: 'parts', label: t('cms.builder.parts') },
                  ...(editable
                    ? [{ value: 'library', label: t('cms.builder.add'), icon: 'plus' as const }]
                    : []),
                ]}
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
              {adding ? (
                <Library sections={sections.data.sections} onAdd={(item) => add(item)} />
              ) : rows.length === 0 ? (
                <div className="flex flex-col gap-2.5 p-2">
                  <p className="text-muted">{t('cms.builder.empty')}</p>
                  {editable &&
                    (Object.keys(STARTS) as (keyof typeof STARTS)[]).map((name) => (
                      <Button key={name} variant="secondary" onClick={() => start(name)}>
                        {t(`cms.builder.starts.${name}`)}
                      </Button>
                    ))}
                </div>
              ) : (
                <SortableList
                  items={rows}
                  nameOf={(r) => words.part(r.block)}
                  onReorder={(next) =>
                    editable &&
                    setBody((b) =>
                      orderParts(
                        b,
                        next.map((r) => r.id),
                      ),
                    )
                  }
                >
                  {(r) => {
                    const hidden = r.block.type === 'section' && r.block.style.hidden;
                    return (
                      <div
                        className={`group flex items-center rounded-[11px] ${r.i === at ? 'bg-brand-wash' : 'hover:bg-sunken'}`}
                      >
                        <button
                          type="button"
                          aria-current={r.i === at ? 'true' : undefined}
                          onClick={() => choose(r.i)}
                          className={`flex min-h-[54px] min-w-0 flex-1 items-center gap-3 px-2 text-start ${hidden ? 'opacity-50' : ''}`}
                        >
                          <Icon
                            name={partIcon(r.block)}
                            size={19}
                            className="shrink-0 text-brand"
                          />
                          <span className="flex min-w-0 flex-col">
                            <span
                              className={`truncate text-[14.5px] font-semibold ${r.i === at ? 'text-brand' : ''}`}
                            >
                              {words.part(r.block)}
                            </span>
                            <span className="truncate text-[12.5px] text-muted">
                              {hidden ? t('cms.builder.isHidden') : gistOf(r.block)}
                            </span>
                          </span>
                        </button>
                        {r.block.type === 'section' && editable && (
                          <IconButton
                            icon={hidden ? 'hidden' : 'eye'}
                            label={t(hidden ? 'cms.builder.show' : 'cms.builder.hide')}
                            onClick={() => act(r.i, 'hide')}
                            className={`size-9 border-0 bg-transparent ${hidden || r.i === at ? '' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}`}
                          />
                        )}
                      </div>
                    );
                  }}
                </SortableList>
              )}
            </div>
          </nav>
          <div className={`${pane('preview')} min-w-0 flex-1 bg-sunken p-2 lg:p-4`}>
            <StudioFrame
              siteUrl={sections.data.siteUrl}
              locale={draft.locale}
              device={device}
              messages={messages}
              onReply={onReply}
              ref={studio}
              covered={dragged !== null}
            />
          </div>
          <aside
            aria-label={t('cms.builder.settings')}
            className={`${pane('settings')} w-full shrink-0 flex-col gap-4 overflow-y-auto border-s border-line bg-surface p-4 lg:w-[340px] xl:w-[360px]`}
          >
            {part && at !== null ? (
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
                onClose={() => setChosen(null)}
                media={media}
                onMedia={state.addMedia}
                error={save.error}
              />
            ) : !pageOpen ? (
              <div className="flex flex-col items-center gap-2 px-4 pt-16 text-center">
                <Icon name="steps" size={30} className="text-muted" />
                <h2 className="font-display text-[18px] font-semibold">
                  {t('cms.builder.choose')}
                </h2>
                <p className="text-muted">{t('cms.builder.chooseHint')}</p>
                <Button
                  variant="secondary"
                  icon="settings"
                  className="mt-3"
                  onClick={() => setPageOpen(true)}
                >
                  {t('cms.builder.pageSettings')}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1">
                  <h2 className="min-w-0 flex-1 font-display text-[17px] font-semibold">
                    {t('cms.builder.pageSettings')}
                  </h2>
                  <IconButton
                    icon="close"
                    label={t('common.close')}
                    className="border-0"
                    onClick={() => setPageOpen(false)}
                  />
                </div>
                <TabsLine
                  label={t('cms.builder.pageSettings')}
                  value={pageTab}
                  options={PAGE_TABS.map((value) => ({
                    value,
                    label: t(`cms.builder.pageTabs.${value}`),
                  }))}
                  onChange={setPageTab}
                />
                {pageTab === 'page' ? (
                  <EntryFields kind={kind} state={state} withSummary />
                ) : pageTab === 'seo' ? (
                  <SeoFields state={state} catalog={catalog} />
                ) : (
                  <>
                    <PublishCard kind={kind} entry={entry} dirty={dirty} onChange={state.load} />
                    {entry && <HistoryCard kind={kind} entry={entry} onRestore={state.load} />}
                  </>
                )}
              </>
            )}
          </aside>
        </div>
        <DragOverlay dropAnimation={null}>
          {dragged && (
            <span className="flex min-h-11 items-center gap-2 rounded-[10px] bg-brand px-3 font-semibold text-on-brand shadow-lg">
              <Icon name={dragged.icon} size={18} />
              {dragged.name}
            </span>
          )}
        </DragOverlay>
      </DndContext>
      <div
        role="group"
        aria-label={t('cms.builder.view')}
        className="flex shrink-0 border-t border-line bg-surface lg:hidden"
      >
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={`min-h-12 flex-1 font-semibold ${view === v ? 'text-brand shadow-[inset_0_2px_0] shadow-brand' : 'text-muted'}`}
          >
            {t(`cms.builder.views.${v}`)}
          </button>
        ))}
      </div>
      <ConfirmDialog
        open={leaving}
        title={t('cms.builder.leave.title')}
        text={t('cms.builder.leave.text')}
        confirm={t('cms.builder.leave.confirm')}
        onConfirm={() => void navigate(k.base)}
        onClose={() => setLeaving(false)}
      />
    </div>
  );
}
