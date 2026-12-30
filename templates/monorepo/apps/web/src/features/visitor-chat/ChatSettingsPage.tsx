import { useState, type ReactNode } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ChatSettings, UpdateChatSettings } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Field, Input, Textarea } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { ErrorState, Skeleton } from '@/components/States';
import { Switch } from '@/components/Switch';
import { useToast } from '@/components/useToast';
import { WordsFields } from '@/features/cms/components/WordsFields';
import { wordsOf, type Words } from '@/features/cms/words';
import { useBackToSettings } from '@/layout/settings';
import { fieldError } from '@/lib/errors';
import { sameData } from '@/lib/same';

/** The site's chat: on or off, its words, what it is told, when it offers a call, and its limits. */
export function ChatSettingsPage() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.visitorChat, 'settings'],
    queryFn: api.visitorChat.settings,
    refetchOnWindowFocus: false,
  });
  return (
    <>
      <PageHeader
        back={useBackToSettings()}
        title={t('visitorChat.settings.title')}
        subtitle={t('visitorChat.settings.subtitle')}
      />
      {q.isPending ? (
        <Skeleton rows={8} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <SettingsForm initial={q.data} />
      )}
    </>
  );
}

/** The settings as the form holds them: a question a line, and the numbers as typed. */
const valuesOf = ({ suggestions, name, greeting, thanks, ...rest }: ChatSettings) => ({
  ...rest,
  name: wordsOf(name),
  greeting: wordsOf(greeting),
  thanks: wordsOf(thanks),
  ar: suggestions.ar.join('\n'),
  en: suggestions.en.join('\n'),
  askAfter: String(rest.askAfter),
  questionsPerChat: String(rest.questionsPerChat),
  questionsPerVisitor: String(rest.questionsPerVisitor),
  questionsPerDay: String(rest.questionsPerDay),
});
type Values = ReturnType<typeof valuesOf>;

const linesIn = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
/** What the API refuses says which field: what is no number is sent as it is. */
const numberIn = (typed: string) => (typed.trim() === '' ? NaN : Number(typed));
const both = ({ ar, en }: Words) => ({ ar: ar.trim(), en: en.trim() || null });
const bodyOf = ({ ar, en, hasModel: _, ...v }: Values): UpdateChatSettings => ({
  ...v,
  name: both(v.name),
  greeting: both(v.greeting),
  thanks: both(v.thanks),
  suggestions: { ar: linesIn(ar), en: linesIn(en) },
  askAfter: numberIn(v.askAfter),
  questionsPerChat: numberIn(v.questionsPerChat),
  questionsPerVisitor: numberIn(v.questionsPerVisitor),
  questionsPerDay: numberIn(v.questionsPerDay),
});

function SettingsForm({ initial }: { initial: ChatSettings }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const editable = can('visitor-chat-settings:update');
  const [saved, setSaved] = useState(() => valuesOf(initial));
  const [values, setValues] = useState(saved);
  const set = (patch: Partial<Values>) => setValues((v) => ({ ...v, ...patch }));
  const save = useMutation({
    mutationFn: () => api.visitorChat.saveSettings(bodyOf(values)),
    onSuccess: (now) => {
      setSaved(valuesOf(now));
      setValues(valuesOf(now));
      client.setQueryData([...keys.visitorChat, 'settings'], now);
      toast(t('visitorChat.settings.saved'));
    },
  });
  const words = (k: 'name' | 'greeting' | 'thanks', rows?: number) => (
    <WordsFields
      label={t(`visitorChat.settings.${k}`)}
      value={values[k]}
      onChange={(v) => set({ [k]: v })}
      error={(l) => fieldError(save.error, `${k}.${l}`)}
      rows={rows}
    />
  );
  const text = (
    k: 'instructions' | 'handover' | 'ar' | 'en',
    label: string,
    rows: number,
    { hint, path = k }: { hint?: string; path?: string } = {},
  ) => (
    <Field label={label} hint={hint} error={fieldError(save.error, path)}>
      {(p) => (
        <Textarea
          {...p}
          rows={rows}
          dir={k === 'en' ? 'ltr' : undefined}
          value={values[k]}
          onChange={(e) => set({ [k]: e.target.value })}
        />
      )}
    </Field>
  );
  const number = (
    k: 'askAfter' | 'questionsPerChat' | 'questionsPerVisitor' | 'questionsPerDay',
    hint?: string,
  ) => (
    <Field label={t(`visitorChat.settings.${k}`)} hint={hint} error={fieldError(save.error, k)}>
      {(p) => (
        <Input
          {...p}
          dir="ltr"
          inputMode="numeric"
          value={values[k]}
          onChange={(e) => set({ [k]: e.target.value })}
        />
      )}
    </Field>
  );
  const flag = (k: 'enabled' | 'offerWhatsapp') => (
    <Switch checked={values[k]} disabled={!editable} onChange={(on) => set({ [k]: on })}>
      <span className="font-medium">{t(`visitorChat.settings.${k}`)}</span>
    </Switch>
  );

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (editable) save.mutate();
      }}
    >
      {!initial.hasModel && (
        <p className="rounded-xl border border-amber bg-amber-soft p-3.5 text-[13.5px]">
          {t('visitorChat.settings.noModel')}{' '}
          {can('ai-settings:view') && (
            <Link to="/ai/model" className="font-semibold text-brand hover:underline">
              {t('visitorChat.settings.setModel')}
            </Link>
          )}
        </p>
      )}
      <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4">
        <legend className="sr-only">{t('visitorChat.settings.title')}</legend>
        <Part title={t('visitorChat.settings.show')} about={t('visitorChat.settings.showText')}>
          {flag('enabled')}
          {words('name')}
          {words('greeting', 2)}
          <div className="grid gap-4 sm:grid-cols-2">
            {text('ar', t('visitorChat.settings.suggestionsAr'), 4, {
              hint: t('visitorChat.settings.suggestionsHint'),
              path: 'suggestions.ar',
            })}
            {text('en', t('visitorChat.settings.suggestionsEn'), 4, { path: 'suggestions.en' })}
          </div>
        </Part>
        <Part
          title={t('visitorChat.settings.answers')}
          about={t('visitorChat.settings.answersText')}
        >
          {text('instructions', t('visitorChat.settings.instructions'), 5, {
            hint: t('visitorChat.settings.instructionsHint'),
          })}
          {text('handover', t('visitorChat.settings.handover'), 2)}
        </Part>
        <Part
          title={t('visitorChat.settings.contact')}
          about={t('visitorChat.settings.contactText')}
        >
          {number('askAfter', t('visitorChat.settings.askAfterHint'))}
          {words('thanks', 2)}
          {flag('offerWhatsapp')}
        </Part>
        <Part title={t('visitorChat.settings.limits')} about={t('visitorChat.settings.limitsText')}>
          <div className="grid gap-4 sm:grid-cols-3">
            {number('questionsPerChat')}
            {number('questionsPerVisitor')}
            {number('questionsPerDay')}
          </div>
          {can('ai-usage:view') && (
            <Link
              to="/ai/usage"
              className="self-start text-[13.5px] font-semibold text-brand hover:underline"
            >
              {t('visitorChat.settings.costLink')}
            </Link>
          )}
        </Part>
      </fieldset>
      <SaveBar
        dirty={!sameData(values, saved)}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          setValues(saved);
          save.reset();
        }}
      />
    </form>
  );
}

/** One subject of the page: what it is about, and its fields. */
function Part({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  return (
    <Card aria-label={title}>
      <CardHeader title={title} />
      <div className="flex flex-col gap-4 px-4 pb-4">
        <p className="-mt-2 text-[13.5px] text-muted">{about}</p>
        {children}
      </div>
    </Card>
  );
}
