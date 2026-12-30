import { useMemo, useState } from 'react';
import { isHttpError } from '@rawasi/http';
import { newSection, type SectionCatalog } from '@rawasi/cms';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type {
  CmsSharedSection,
  MediaRef,
  SectionBlock,
  SectionDefinition,
} from '@starter/api-types';
import { SITE_LOCALES, type StudioMessage, type StudioReply } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Card, PageHeader } from '@/components/Layout';
import { LeaveGuard } from '@/components/LeaveGuard';
import { OpenRecord, type ListLink } from '@/components/records/RecordPage';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { sameData } from '@/lib/same';
import { setText } from '../builder/body';
import { PartPanel } from '../builder/PartPanel';
import { StudioFrame, type Device } from '../builder/StudioFrame';
import { useWorkbench } from '../builder/useWorkbench';
import { DeviceSwitch, FullSwitch, Workbench } from '../builder/Workbench';
import { sectionIcon, useSectionWords } from '../builder/words';
import { Segments } from '../components/Choice';
import { LinksOf } from '../links/LinksOf';
import { refreshSources } from '../links/queries';
import { SourcesList } from '../links/Sources';
import { useSections } from '../useSite';
import { SHARED } from './kinds';
import { useShown } from './useShown';

/** A section kept once: on the site as it is changed, beside its settings and what shows it. */
export function CmsSharedSectionPage() {
  const { t } = useTranslation();
  const client = useQueryClient();
  // Opened again as someone else saved it, the form begins on that.
  const [begun, setBegun] = useState(0);
  const reload = async () => {
    await client.refetchQueries({ queryKey: keys.cms.sharedSections });
    setBegun((n) => n + 1);
  };
  return (
    <OpenRecord
      queryKey={keys.cms.sharedSections}
      read={api.cms.sharedSections.get}
      back={{ to: '/cms/shared-sections', label: t('cms.shared.title') }}
    >
      {(section, back) => <Opened key={begun} section={section} back={back} onReload={reload} />}
    </OpenRecord>
  );
}

function Opened({
  section,
  back,
  onReload,
}: {
  section: CmsSharedSection | undefined;
  back: ListLink;
  onReload: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const sections = useSections();
  const [picked, setPicked] = useState<SectionDefinition | null>(null);
  if (sections.isPending) return <Skeleton rows={6} />;
  if (sections.isError)
    return <ErrorState error={sections.error} onRetry={() => void sections.refetch()} />;
  const all = sections.data.sections;
  const definition = section ? all.find((s) => s.type === section.section) : picked;
  if (!definition)
    return section ? (
      <ErrorState error={new Error(section.section)} />
    ) : (
      <>
        <PageHeader back={back} title={t('cms.shared.add')} subtitle={t('cms.shared.pickKind')} />
        <Kinds sections={all.filter((s) => s.type !== SHARED)} onPick={setPicked} />
      </>
    );
  return (
    <Editor
      initial={section ?? null}
      definition={definition}
      catalog={Object.fromEntries(all.map((s) => [s.type, s]))}
      siteUrl={sections.data.siteUrl}
      back={back}
      onReload={onReload}
    />
  );
}

/** What a new one may be: any kind of section a page has. */
function Kinds({
  sections,
  onPick,
}: {
  sections: readonly SectionDefinition[];
  onPick: (section: SectionDefinition) => void;
}) {
  const words = useSectionWords();
  return (
    <Card className="p-3 sm:p-4">
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => (
          <li key={s.type}>
            <button
              type="button"
              onClick={() => onPick(s)}
              className="flex h-full min-h-14 w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-start hover:border-brand hover:bg-brand-wash"
            >
              <Icon name={sectionIcon(s.type)} size={20} className="shrink-0 text-brand" />
              <span className="min-w-0">
                <span className="block font-semibold">{words.name(s.type)}</span>
                <span className="block text-[12.5px] text-muted">{words.about(s.type)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

interface Draft {
  name: string;
  locale: 'ar' | 'en';
  block: SectionBlock;
}

function Editor({
  initial,
  definition,
  catalog,
  siteUrl,
  back,
  onReload,
}: {
  initial: CmsSharedSection | null;
  definition: SectionDefinition;
  catalog: SectionCatalog;
  siteUrl: string;
  back: ListLink;
  onReload: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const navigate = useNavigate();
  const client = useQueryClient();
  const words = useSectionWords();
  const bench = useWorkbench();
  const [entry, setEntry] = useState(initial);
  const [saved, setSaved] = useState<Draft>(() => ({
    name: initial?.name ?? '',
    locale: initial?.locale ?? 'ar',
    block: initial?.block ?? newSection(definition),
  }));
  const [draft, setDraft] = useState(saved);
  const [media, setMedia] = useState<Record<string, MediaRef>>(() =>
    Object.fromEntries((initial?.media ?? []).map((m) => [m.id, m])),
  );
  const [device, setDevice] = useState<Device>(() =>
    window.innerWidth < 1024 ? 'phone' : 'desktop',
  );
  const editable = can(`cms-shared-sections:${entry ? 'update' : 'create'}`);
  const dirty = !sameData(draft, saved);

  const save = useMutation({
    mutationFn: ({ name, block, locale }: Draft) =>
      entry
        ? api.cms.sharedSections.update(entry.id, { name, block, version: entry.version })
        : api.cms.sharedSections.create({ name, block, locale }),
    onSuccess: (now, sent) => {
      setEntry(now);
      const kept = { name: now.name, locale: now.locale, block: now.block };
      setSaved(kept);
      // What was typed while the save was on its way stays, to be saved next.
      setDraft((d) => (d === sent ? kept : d));
      client.setQueryData([...keys.cms.sharedSections, now.id], now);
      void client.invalidateQueries({ queryKey: keys.cms.sharedSections });
      refreshSources(client);
      toast(t(entry ? 'cms.shared.saved' : 'cms.shared.created'));
      if (!entry) void navigate(`/cms/shared-sections/${now.id}`, { replace: true });
    },
  });
  const trySave = () => editable && dirty && !save.isPending && save.mutate(draft);

  const blocks = useMemo(() => [draft.block], [draft.block]);
  const shown = useShown(blocks, catalog, draft.locale);
  const messages = useMemo<StudioMessage[]>(
    () => [
      {
        kind: 'draft',
        draft: {
          title: draft.name,
          summary: null,
          blocks,
          media: Object.values(media),
          forms: shown.forms,
        },
      },
    ],
    [draft.name, blocks, media, shown.forms],
  );
  const onReply = (reply: StudioReply) => {
    if (reply.kind === 'edit' && editable)
      setDraft((d) => {
        const next = setText({ blocks: [d.block], keys: [''] }, reply.path, reply.text).blocks[0];
        return next?.type === 'section' ? { ...d, block: next } : d;
      });
    if (reply.kind === 'key' && reply.key === 'save') trySave();
    if (reply.kind === 'key' && reply.key === 'close') bench.close();
  };
  const conflict = isHttpError(save.error) && save.error.code === 'CMS_EDIT_CONFLICT';

  return (
    <>
      <Workbench
        bench={bench}
        device={device}
        label={t('cms.builder.tools')}
        bar={
          <>
            <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-2 py-1.5 sm:px-3.5">
              <IconButton
                icon="back"
                label={t('cms.editor.backTo', { page: back.label })}
                className="border-0"
                onClick={() => void navigate(back.to, { state: back.state })}
              />
              <div className="flex min-w-0 flex-[1_1_180px] flex-col">
                <input
                  aria-label={t('cms.shared.name')}
                  placeholder={t('cms.shared.namePlaceholder')}
                  aria-invalid={fieldError(save.error, 'name') ? true : undefined}
                  value={draft.name}
                  maxLength={120}
                  readOnly={!editable}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="-mt-1.5 -mb-1 min-w-0 rounded-md bg-transparent px-1 font-display text-[17px] font-semibold -outline-offset-2 hover:bg-sunken focus:bg-sunken aria-invalid:outline aria-invalid:outline-danger"
                />
                <span role="status" className="truncate px-1 text-[12.5px] text-muted">
                  {words.name(definition.type)}
                  {' · '}
                  {dirty || !entry ? t('cms.builder.unsaved') : t('cms.builder.allSaved')}
                </span>
              </div>
              {entry ? (
                <span className="px-2 text-[13.5px] text-muted">
                  {t(`cms.locales.${draft.locale}`)}
                </span>
              ) : (
                <Segments
                  label={t('cms.language')}
                  value={draft.locale}
                  onChange={(locale) => setDraft({ ...draft, locale })}
                  options={SITE_LOCALES.map((value) => ({
                    value,
                    label: t(`cms.locales.${value}`),
                  }))}
                />
              )}
              <DeviceSwitch device={device} onDevice={setDevice} />
              <FullSwitch bench={bench} />
              {editable && (
                <Button busy={save.isPending} disabled={!dirty} onClick={trySave}>
                  {t(entry ? 'cms.builder.saveLive' : 'cms.shared.submit')}
                </Button>
              )}
            </header>
            {save.error ? (
              <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2">
                <div className="min-w-0 flex-1">
                  <FormError error={save.error} />
                </div>
                {conflict && (
                  <Button variant="secondary" onClick={() => void onReload()}>
                    {t('cms.editor.reload')}
                  </Button>
                )}
              </div>
            ) : null}
          </>
        }
        tools={
          <LinksOf locale={draft.locale} targets={entry?.links}>
            <fieldset
              disabled={!editable}
              className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-3 pb-6 sm:p-4"
            >
              <PartPanel
                block={draft.block}
                index={0}
                phone={device === 'phone'}
                definition={definition}
                onChange={(b) => b.type === 'section' && setDraft((d) => ({ ...d, block: b }))}
                media={media}
                onMedia={(m) => setMedia((x) => ({ ...x, [m.id]: m }))}
                error={save.error}
              />
              {entry && (
                <section
                  aria-label={t('cms.shared.uses')}
                  className="flex flex-col gap-1.5 border-t border-line-soft pt-4"
                >
                  <h2 className="text-[13px] font-semibold text-ink-2">{t('cms.shared.uses')}</h2>
                  {entry.uses.length > 0 ? (
                    <>
                      <p className="text-[13px] text-muted">{t('cms.shared.usesNote')}</p>
                      <SourcesList sources={entry.uses} total={entry.uses.length} />
                    </>
                  ) : (
                    <p className="text-[13px] text-muted">{t('cms.shared.unused')}</p>
                  )}
                </section>
              )}
            </fieldset>
          </LinksOf>
        }
      >
        <StudioFrame
          siteUrl={siteUrl}
          locale={draft.locale}
          device={device}
          bare={bench.full}
          messages={messages}
          onReply={onReply}
        />
      </Workbench>
      <LeaveGuard dirty={editable && dirty} busy={save.isPending} />
    </>
  );
}
