import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { normalizeArabic } from '@rawasi/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CmsWord } from '@starter/api-types';
import { partsAmiss } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';
import { WordsFields } from '../components/WordsFields';
import type { Words } from '../words';
import {
  changesOf,
  GROUPS,
  SITE_WORDS,
  typedOf,
  type Group,
  type SiteWord,
  type TypedWords,
} from './list';

/** The words the site says by itself, in the staff's own words where they wrote some. */
export function CmsWordsPage() {
  // Read once: a background refetch must never replace what is being typed.
  const q = useQuery({
    queryKey: keys.cms.words,
    queryFn: api.cms.words.list,
    refetchOnWindowFocus: false,
  });
  if (q.isPending) return <Skeleton rows={6} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <WordsForm initial={q.data} />;
}

const NONE: Words = { ar: '', en: '' };
const CHANGED = 'changed';

function WordsForm({ initial }: { initial: CmsWord[] }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [first, setFirst] = useState(() => typedOf(initial));
  const [typed, setTyped] = useState(first);
  const [shown, setShown] = useState<Group | typeof CHANGED>(GROUPS[0]!);
  const [search, setSearch] = useState('');
  const [tried, setTried] = useState(false);
  const changes = changesOf(first, typed);
  const save = useMutation({
    mutationFn: (_: TypedWords) => api.cms.words.save(changes),
    onSuccess: (saved, sent) => {
      const now = typedOf(saved);
      setFirst(now);
      // What was typed while the save was on its way stays, to be saved next.
      setTyped((v) => (v === sent ? now : v));
      setTried(false);
      client.setQueryData(keys.cms.words, saved);
      toast(t('cms.words.saved'));
    },
  });
  const editable = can('cms-words:update');

  /** What is wrong with a word as it is typed: a part it lost, or one nobody fills. */
  const wrong = (word: SiteWord, language: keyof Words): string | undefined => {
    const text = typed[word.key]?.[language].trim();
    if (!text) return undefined;
    const { lost, unknown } = partsAmiss(word.key, word.usual[language], text);
    if (lost[0]) return t('cms.words.lost', { part: written(lost[0]) });
    if (unknown[0]) return t('cms.words.unknown', { part: written(unknown[0]) });
    return undefined;
  };
  const amiss = (word: SiteWord) => Boolean(wrong(word, 'ar') ?? wrong(word, 'en'));
  const isChanged = ({ key }: SiteWord) => Boolean(typed[key]?.ar.trim() || typed[key]?.en.trim());

  const wanted = normalizeArabic(search);
  const has = (text: string | undefined) => normalizeArabic(text ?? '').includes(wanted);
  const words = SITE_WORDS.filter((word) => {
    if (tried && amiss(word)) return true;
    if (wanted) {
      const now = typed[word.key];
      return [word.usual.ar, word.usual.en, now?.ar, now?.en].some(has);
    }
    return shown === CHANGED ? isChanged(word) : word.group === shown;
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!editable) return;
        // One that is wrong is brought into sight, whatever part is open.
        if (SITE_WORDS.some(amiss)) setTried(true);
        else save.mutate(typed);
      }}
    >
      <PageHeader
        back={useBackToSettings()}
        title={t('cms.words.title')}
        subtitle={t('cms.words.subtitle')}
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onSearch={setSearch} placeholder={t('cms.words.search')} />
      </div>
      {!wanted && (
        <FilterTabs
          label={t('cms.words.parts')}
          value={shown}
          onChange={setShown}
          options={[
            ...GROUPS.map((g) => ({ value: g, label: t(`cms.words.groups.${g}`) })),
            { value: CHANGED, label: t('cms.words.changed') },
          ]}
        />
      )}
      <Card aria-label={t('cms.words.title')}>
        {words.length === 0 ? (
          <EmptyState>{t(wanted ? 'common.noResults' : 'cms.words.none')}</EmptyState>
        ) : (
          <fieldset disabled={!editable} className="min-w-0">
            <legend className="sr-only">{t('cms.words.title')}</legend>
            <ul className="divide-y divide-line">
              {words.map((word) => (
                <li key={word.key} className="flex flex-col gap-2 p-4">
                  <WordsFields
                    label={word.usual.ar}
                    hint={
                      word.parts.length > 0
                        ? t('cms.words.keep', { parts: word.parts.map(written).join(' ') })
                        : undefined
                    }
                    value={typed[word.key] ?? NONE}
                    usual={word.usual}
                    rows={Math.max(word.usual.ar.length, word.usual.en.length) > 70 ? 3 : undefined}
                    onChange={(value) => setTyped((v) => ({ ...v, [word.key]: value }))}
                    error={(language) => wrong(word, language)}
                  />
                  {editable && isChanged(word) && (
                    <Button
                      variant="ghost"
                      className="self-start"
                      aria-label={t('cms.words.resetOne', { word: word.usual.ar })}
                      onClick={() => setTyped((v) => ({ ...v, [word.key]: NONE }))}
                    >
                      {t('cms.words.reset')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </fieldset>
        )}
      </Card>
      <SaveBar
        dirty={changes.length > 0}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          setTyped(first);
          setTried(false);
          save.reset();
        }}
      />
    </form>
  );
}

/** A part as it is written in a word, kept in its direction inside an Arabic sentence. */
const written = (part: string) => `\u2066{{${part}}}\u2069`;
