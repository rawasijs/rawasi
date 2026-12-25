import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { CmsEntryOption } from '@starter/api-types';
import { api } from '@/api/client';
import { Combobox } from '@/components/Combobox';
import { Card } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Segments } from '../components/Choice';
import { ENTRY_KINDS, type EntryKind } from '../entries/kinds';
import { OpenAgain } from '../entries/OpenAgain';
import { SeoFields } from '../entries/SeoFields';
import { useEntry, type Entry } from '../entries/useEntry';
import { legible } from '../links/words';

const KINDS: EntryKind[] = ['page', 'post'];

/** One page or post in search: chosen here, its report and previews beside what to write. */
export function OnePage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const kind: EntryKind = params.get('kind') === 'post' ? 'post' : 'page';
  const id = params.get('id');
  const locale: 'ar' | 'en' = params.get('locale') === 'en' ? 'en' : 'ar';
  const k = ENTRY_KINDS[kind];
  const set = (next: Record<string, string | null>) =>
    setParams(
      (p) => {
        for (const [key, value] of Object.entries(next))
          if (value) p.set(key, value);
          else p.delete(key);
        return p;
      },
      { replace: true },
    );
  const q = useQuery({
    queryKey: [...k.key, id],
    queryFn: (): Promise<Entry> =>
      kind === 'page' ? api.cms.pages.get(id!) : api.cms.posts.get(id!),
    enabled: !!id,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  return (
    <>
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <Segments
          label={t('cms.seo.pick')}
          value={kind}
          onChange={(v) => set({ kind: v, id: null })}
          options={KINDS.map((value) => ({ value, label: t(`cms.seo.kinds.${value}`) }))}
        />
        <div className="min-w-[240px] flex-1">
          <Combobox<CmsEntryOption>
            key={`${kind}-${locale}`}
            label={t('cms.seo.pick')}
            value={id}
            valueLabel={q.data?.title}
            placeholder={t('cms.seo.pickPage')}
            searchPlaceholder={t('cms.seo.pickSearch')}
            onChange={(o) => set({ id: o.id })}
            fetchPage={(p) => {
              const query = { ...p, locale, includeIds: p.includeIds?.join(',') };
              return kind === 'page' ? api.cms.pages.lookup(query) : api.cms.posts.lookup(query);
            }}
            getId={(o) => o.id}
            render={(o) => ({ primary: o.title, secondary: legible(o.path) })}
          />
        </div>
        <Segments
          label={t('cms.language')}
          value={locale}
          onChange={(l) => set({ locale: l === 'ar' ? null : l, id: null })}
          options={(['ar', 'en'] as const).map((value) => ({
            value,
            label: t(`cms.locales.${value}`),
          }))}
        />
      </Card>
      {!id ? (
        <Card>
          <EmptyState>{t('cms.seo.pickFirst')}</EmptyState>
        </Card>
      ) : q.isPending ? (
        <Skeleton rows={5} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Editor
          key={q.data.id}
          kind={kind}
          entry={q.data}
          reread={async () => (await q.refetch()).data ?? null}
        />
      )}
    </>
  );
}

function Editor({
  kind,
  entry,
  reread,
}: {
  kind: EntryKind;
  entry: Entry;
  reread: () => Promise<Entry | null>;
}) {
  const { t } = useTranslation();
  const state = useEntry(kind, entry, reread);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (state.editable) state.save.mutate();
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="min-w-0 flex-1 font-display text-[20px] font-semibold">
          {state.draft.title}
        </h2>
        <Link to={`${ENTRY_KINDS[kind].base}/${entry.id}`} className="font-semibold text-brand">
          {t('cms.seo.openEditor')}
        </Link>
      </div>
      <fieldset disabled={!state.editable} className="min-w-0">
        <SeoFields state={state} wide />
      </fieldset>
      <SaveBar
        dirty={state.dirty}
        busy={state.save.isPending}
        error={state.save.error}
        mend={state.conflict && <OpenAgain state={state} />}
        onUndo={state.revert}
        wholeAddress
      />
    </form>
  );
}
