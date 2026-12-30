import { useState, type ReactNode } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { HttpError } from '@rawasi/http';
import { latinNumeric } from '@rawasi/shared';
import type { AiSettings, UpdateAiSettings } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Field, Input, Select } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import i18n from '@/i18n';
import { useBackToSettings } from '@/layout/settings';
import { errorMessage, fieldError } from '@/lib/errors';
import { PROVIDERS, providerOf, REACHED, type Provider } from './providers';

/** The AI model the whole app uses: whose, which, its key and its price. */
export function AiModelPage() {
  const { t } = useTranslation();
  const settings = useQuery({
    queryKey: [...keys.ai, 'settings'],
    queryFn: api.ai.settings,
    refetchOnWindowFocus: false,
  });
  return (
    <>
      <PageHeader
        back={useBackToSettings()}
        title={t('ai.model.title')}
        subtitle={t('ai.model.subtitle')}
      />
      {settings.isPending ? (
        <Skeleton rows={6} />
      ) : settings.isError ? (
        <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <ModelForm settings={settings.data} />
      )}
    </>
  );
}

interface Draft {
  who: Provider;
  model: string;
  baseUrl: string;
  apiKey: string;
  /** Dollars a million tokens, as typed. */
  priceInput: string;
  priceOutput: string;
}
const dollars = (cents: number) => (cents > 0 ? String(cents / 100) : '');
const centsOf = (typed: string) => Math.max(0, Math.round(Number(latinNumeric(typed)) * 100) || 0);
/** What is written for the model in use, else what is known of this one. */
function pricesOf(s: AiSettings, model: string) {
  const known = s.prices.find((p) => p.model === model);
  const own = s.model === model && s.priceInput > 0;
  return {
    priceInput: dollars(own ? s.priceInput : (known?.input ?? 0)),
    priceOutput: dollars(own ? s.priceOutput : (known?.output ?? 0)),
  };
}
const draftOf = (s: AiSettings): Draft => ({
  who: providerOf(s),
  model: s.provider === 'none' ? '' : s.model,
  baseUrl: s.baseUrl ?? '',
  apiKey: '',
  ...pricesOf(s, s.model),
});
const addressOf = (d: Draft) =>
  d.who === 'other' ? d.baseUrl.trim() || null : REACHED[d.who].baseUrl;

/** Why the provider did not answer: it refused the key, it is not at this address, or its own fault. */
function failureOf(e: unknown): 'refused' | 'unreachable' | null {
  const error = e instanceof HttpError ? e.errors[0] : undefined;
  if (error?.code !== 'AI_PROVIDER_ERROR') return null;
  const status = error.meta?.status;
  if (status === null || status === 404) return 'unreachable';
  return [400, 401, 403].includes(Number(status)) ? 'refused' : null;
}
const failureText = (e: unknown) => {
  const known = failureOf(e);
  return known ? i18n.t(`ai.model.${known}`) : errorMessage(e);
};

function ModelForm({ settings }: { settings: AiSettings }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const editable = can('ai-settings:update');
  // What is typed stays the person's: read again only once saved.
  const [saved, setSaved] = useState(settings);
  const [draft, setDraft] = useState(() => draftOf(settings));
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const setModel = (model: string) => set({ model, ...pricesOf(saved, model) });
  const own = REACHED[draft.who];
  const baseUrl = addressOf(draft);
  const keyKept =
    saved.keyHint !== null && saved.provider === own.provider && saved.baseUrl === baseUrl;
  const apiKey = draft.apiKey.trim() || undefined;

  const models = useMutation({
    mutationFn: () => api.ai.models({ provider: own.provider, baseUrl, apiKey }),
    onSuccess: ({ models: [first] }) => {
      if (first && !draft.model) setModel(first);
    },
  });
  const save = useMutation({
    mutationFn: () => {
      const body: UpdateAiSettings = {
        provider: own.provider,
        model: draft.model.trim(),
        baseUrl,
        priceInput: centsOf(draft.priceInput),
        priceOutput: centsOf(draft.priceOutput),
        ...(apiKey ? { apiKey } : {}),
      };
      return api.ai.saveSettings(body);
    },
    onSuccess: (now) => {
      setSaved(now);
      setDraft(draftOf(now));
      client.setQueryData([...keys.ai, 'settings'], now);
      void client.invalidateQueries({ queryKey: keys.ai });
      // rawasi:feature assistant
      void client.invalidateQueries({ queryKey: keys.assistant });
      // rawasi:end assistant
      toast(t('ai.model.saved'));
    },
  });
  const choose = (who: Provider) => {
    models.reset();
    save.reset();
    set({
      ...draftOf(saved),
      ...(who === providerOf(saved)
        ? {}
        : { model: '', baseUrl: '', priceInput: '', priceOutput: '' }),
      who,
    });
  };

  const before = draftOf(saved);
  const dirty = (Object.keys(before) as (keyof Draft)[]).some((k) => before[k] !== draft[k]);
  const listed = models.data?.models;
  const on = draft.who !== 'none';

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (editable) save.mutate();
      }}
    >
      {saved.fromServer && saved.provider !== 'none' && (
        <p className="rounded-xl border border-amber bg-amber-soft p-3.5 text-[13.5px]">
          {t('ai.model.fromServer')}
        </p>
      )}
      <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4">
        <legend className="sr-only">{t('ai.model.title')}</legend>
        <Part title={t('ai.model.provider')} text={t('ai.model.providerText')}>
          <div
            role="radiogroup"
            aria-label={t('ai.model.provider')}
            className="grid grid-cols-[repeat(auto-fill,minmax(145px,1fr))] gap-2.5"
          >
            {PROVIDERS.map((p) => (
              <label
                key={p}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 ${draft.who === p ? 'border-brand bg-brand-wash' : 'border-line hover:bg-ground'}`}
              >
                <input
                  type="radio"
                  name="provider"
                  className="mt-1 size-4 accent-brand"
                  checked={draft.who === p}
                  onChange={() => choose(p)}
                />
                <span className="flex flex-col">
                  <span className="font-semibold">{t(`ai.model.providers.${p}`)}</span>
                  <span className="text-[13px] text-muted">{t(`ai.model.makers.${p}`)}</span>
                </span>
              </label>
            ))}
          </div>
        </Part>
        {on && (
          <>
            <Part title={t('ai.model.setup')} text={t('ai.model.setupText')}>
              {draft.who === 'other' && (
                <Field
                  label={t('ai.model.baseUrl')}
                  hint={t('ai.model.baseUrlHint')}
                  error={fieldError(save.error, 'baseUrl') ?? fieldError(models.error, 'baseUrl')}
                >
                  {(p) => (
                    <Input
                      {...p}
                      dir="ltr"
                      type="url"
                      value={draft.baseUrl}
                      placeholder="https://api.example.com/v1"
                      onChange={(e) => set({ baseUrl: e.target.value })}
                    />
                  )}
                </Field>
              )}
              <Field
                label={t('ai.model.key')}
                error={
                  fieldError(save.error, 'apiKey') ??
                  fieldError(models.error, 'apiKey') ??
                  (failureOf(models.error) === 'refused' ? failureText(models.error) : undefined)
                }
                hint={keyKept ? t('ai.model.keyKept', { hint: saved.keyHint }) : undefined}
              >
                {(p) => (
                  <Input
                    {...p}
                    dir="ltr"
                    type="password"
                    autoComplete="off"
                    value={draft.apiKey}
                    onChange={(e) => {
                      models.reset();
                      set({ apiKey: e.target.value });
                    }}
                  />
                )}
              </Field>
              {own.keys && !keyKept && (
                <a
                  href={own.keys}
                  target="_blank"
                  rel="noreferrer"
                  className="-mt-2 inline-flex items-center gap-1.5 self-start text-[13.5px] font-semibold text-brand hover:underline"
                >
                  <Icon name="link" size={16} />
                  {t('ai.model.keyFrom')}
                </a>
              )}
              <div className="flex flex-wrap items-end gap-2.5">
                <Field
                  label={t('ai.model.model')}
                  hint={
                    listed?.length === 0
                      ? t('ai.model.noModels')
                      : listed
                        ? undefined
                        : t('ai.model.modelHint')
                  }
                  error={fieldError(save.error, 'model')}
                  className="flex-[1_1_260px]"
                >
                  {(p) =>
                    listed?.length ? (
                      <Select
                        {...p}
                        dir="ltr"
                        value={draft.model}
                        onChange={(e) => setModel(e.target.value)}
                      >
                        {draft.model !== '' && !listed.includes(draft.model) && (
                          <option value={draft.model}>{draft.model}</option>
                        )}
                        {listed.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <Input
                        {...p}
                        dir="ltr"
                        value={draft.model}
                        onChange={(e) => setModel(e.target.value)}
                      />
                    )
                  }
                </Field>
                {!listed && (
                  <Button
                    variant="secondary"
                    busy={models.isPending}
                    disabled={(!apiKey && !keyKept) || (draft.who === 'other' && !baseUrl)}
                    // The hint's line under the field beside it.
                    className="mb-[25px]"
                    onClick={() => models.mutate()}
                  >
                    {t('ai.model.loadModels')}
                  </Button>
                )}
              </div>
              {models.error !== null && failureOf(models.error) !== 'refused' && (
                <p role="alert" className="text-[13px] text-danger">
                  {failureText(models.error)}
                </p>
              )}
              {!dirty && editable && <TestModel />}
            </Part>
            <Part
              title={t('ai.model.price')}
              text={t('ai.model.priceText')}
              aside={
                <Link
                  to="/ai/usage"
                  className="text-[13.5px] font-semibold text-brand hover:underline"
                >
                  {t('ai.model.usageLink')}
                </Link>
              }
            >
              <div className="grid gap-3.5 sm:grid-cols-2">
                {(['priceInput', 'priceOutput'] as const).map((k) => (
                  <Field key={k} label={t(`ai.model.${k}`)} error={fieldError(save.error, k)}>
                    {(p) => (
                      <Input
                        {...p}
                        dir="ltr"
                        inputMode="decimal"
                        value={draft[k]}
                        onChange={(e) => set({ [k]: e.target.value })}
                      />
                    )}
                  </Field>
                ))}
              </div>
              <p className="text-[13px] text-muted">
                {t(
                  saved.prices.some((p) => p.model === draft.model)
                    ? 'ai.model.priceKnown'
                    : 'ai.model.priceUnknown',
                )}
              </p>
            </Part>
          </>
        )}
      </fieldset>
      <SaveBar
        dirty={dirty}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          setDraft(before);
          save.reset();
          models.reset();
        }}
      />
    </form>
  );
}

/** One subject of the page: what it is about, and its fields. */
function Part({
  title,
  text,
  aside,
  children,
}: {
  title: string;
  text: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card aria-label={title}>
      <CardHeader title={title} aside={aside} />
      <div className="flex flex-col gap-4 px-4 pb-4">
        <p className="-mt-2 text-[13.5px] text-muted">{text}</p>
        {children}
      </div>
    </Card>
  );
}

/** One word asked of the model as saved: the person knows it works before anyone needs it. */
function TestModel() {
  const { t } = useTranslation();
  const test = useMutation({ mutationFn: api.ai.test });
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="outline" icon="bolt" busy={test.isPending} onClick={() => test.mutate()}>
        {t('ai.model.test')}
      </Button>
      <span role="status" className="flex items-center gap-1.5 text-[14px]">
        {test.isSuccess && (
          <>
            <Icon name="check" size={18} className="text-brand" />
            {t('ai.model.works')}
          </>
        )}
        {test.error !== null && <span className="text-danger">{failureText(test.error)}</span>}
      </span>
    </div>
  );
}
