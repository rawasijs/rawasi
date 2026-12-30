import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { SendingService } from '@starter/api-types';
import type { Strings } from '@starter/strings';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Card, CardHeader } from '@/components/Layout';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { TestResult } from './TestResult';

type Words = Strings['sending'];
type Provider = keyof Words['providers'];
type FieldName = keyof Words['fields'];

const OFF = 'none';
/** What a field starts with before anything is kept for it. */
const USUAL: Record<string, string | undefined> = { port: '587' };
const EXAMPLES: Record<string, string | undefined> = {
  host: 'smtp.example.com',
  from: 'Name <no-reply@example.com>',
};
const hasHint = (key: string): key is keyof Words['fieldHints'] =>
  key === 'port' || key === 'from' || key === 'sender';

/** Email or SMS: which provider sends it, and what the provider asks for. */
export function ServiceForm({ settings: s }: { settings: SendingService }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const editable = can('sending:update');
  const [chosen, setChosen] = useState<string | null>(null);
  const [typed, setTyped] = useState<Record<string, Record<string, string>>>({});
  const [leaving, setLeaving] = useState(false);
  const provider = chosen ?? s.provider ?? s.providers[0]!.name;
  const fields = s.providers.find((p) => p.name === provider)?.fields ?? [];
  /** A secret starts empty: what is kept of it is only told. */
  const valueOf = (f: (typeof fields)[number]) =>
    typed[provider]?.[f.key] ?? (f.kind === 'secret' ? '' : (f.value ?? USUAL[f.key] ?? ''));
  const dirty = provider !== s.provider || Object.keys(typed[provider] ?? {}).length > 0;
  // What the server has set is in use already: only what is typed here is sent to be saved.
  const body = () => ({
    provider,
    values: Object.fromEntries(fields.map((f) => [f.key, valueOf(f)])),
  });

  const settled = async (words: string) => {
    setTyped({});
    setChosen(null);
    setLeaving(false);
    test.reset();
    await client.invalidateQueries({ queryKey: keys.sending });
    toast(words);
  };
  const test = useMutation({
    mutationFn: () => api.sending.test(s.service, dirty ? body() : {}),
    onSuccess: () => {
      if (!dirty) void client.invalidateQueries({ queryKey: keys.sending });
    },
  });
  const save = useMutation({
    mutationFn: () => api.sending.save(s.service, body()),
    onSuccess: () => settled(t('sending.saved')),
  });
  const release = useMutation({
    mutationFn: () => api.sending.release(s.service),
    onSuccess: () => settled(t('sending.released')),
  });
  const fresh = () => {
    test.reset();
    save.reset();
  };
  // The last of the two pressed says what is wrong with each field.
  const error = save.error ?? test.error;
  const result = test.data ?? (dirty ? null : s.lastTest);
  const options = [...s.providers.map((p) => p.name), ...(s.mayBeOff ? [OFF] : [])];
  const on = s.provider !== null && s.provider !== OFF;
  const leave = t(s.serverProvider ? 'sending.release' : 'sending.remove');
  const name = t(`sending.services.${s.service}.name`);

  return (
    <Card aria-label={name}>
      <CardHeader
        title={name}
        aside={
          <Chip tone={on ? 'brand' : 'amber'}>
            {t(on ? `sending.source.${s.source}` : 'sending.source.none')}
          </Chip>
        }
      />
      <p className="px-4 text-[13.5px] text-muted">{t(`sending.services.${s.service}.about`)}</p>
      <form
        noValidate
        aria-label={name}
        className="flex flex-col gap-4 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          test.reset();
          save.mutate();
        }}
      >
        <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4">
          <div
            role="radiogroup"
            aria-label={t('sending.provider')}
            className="grid gap-2.5 sm:grid-cols-2"
          >
            {options.map((p) => (
              <label
                key={p}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 ${provider === p ? 'border-brand bg-brand-wash' : 'border-line hover:bg-ground'}`}
              >
                <input
                  type="radio"
                  name={`${s.service}-provider`}
                  className="mt-1 size-4 accent-brand"
                  checked={provider === p}
                  onChange={() => {
                    fresh();
                    setChosen(p);
                  }}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">
                    {p === OFF ? t('sending.off') : t(`sending.providers.${p as Provider}.name`)}
                  </span>
                  <span className="text-[13px] text-muted">
                    {p === OFF
                      ? t('sending.offAbout')
                      : t(`sending.providers.${p as Provider}.about`)}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {fields.length > 0 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              {fields.map((f) => {
                const label = t(`sending.fields.${f.key as FieldName}`);
                const secret = f.kind === 'secret';
                return (
                  <Field
                    key={`${provider}.${f.key}`}
                    label={f.required ? label : `${label} ${t('common.optional')}`}
                    hint={
                      secret
                        ? f.value
                          ? t('sending.kept', { preview: f.value })
                          : t('sending.secret')
                        : hasHint(f.key)
                          ? t(`sending.fieldHints.${f.key}`)
                          : undefined
                    }
                    error={fieldError(error, f.key)}
                  >
                    {(p) => (
                      <Input
                        {...p}
                        dir={f.key === 'from' ? 'auto' : 'ltr'}
                        type={secret ? 'password' : 'text'}
                        // The service's, not the person's: no browser fills it or offers to keep it.
                        autoComplete={secret ? 'new-password' : 'off'}
                        inputMode={f.key === 'port' ? 'numeric' : undefined}
                        placeholder={secret && f.value ? '••••••••••••' : EXAMPLES[f.key]}
                        value={valueOf(f)}
                        onChange={(e) => {
                          const { value } = e.target;
                          fresh();
                          setTyped((all) => ({
                            ...all,
                            [provider]: { ...all[provider], [f.key]: value },
                          }));
                        }}
                      />
                    )}
                  </Field>
                );
              })}
            </div>
          )}
        </fieldset>
        <div role="status">{result && <TestResult test={result} />}</div>
        <FormError error={error} />
        {editable && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="submit" busy={save.isPending} disabled={!dirty}>
              {t('sending.save')}
            </Button>
            {provider !== OFF && (
              <Button
                variant="secondary"
                icon="mail"
                busy={test.isPending}
                onClick={() => {
                  save.reset();
                  test.mutate();
                }}
              >
                {t('sending.try')}
              </Button>
            )}
            {s.source === 'admin' && (
              <Button variant="ghost" onClick={() => setLeaving(true)}>
                {leave}
              </Button>
            )}
          </div>
        )}
      </form>
      <ConfirmDialog
        open={leaving}
        title={leave}
        text={t(s.serverProvider ? 'sending.releaseText' : 'sending.removeText')}
        confirm={t('sending.releaseConfirm')}
        busy={release.isPending}
        error={release.error}
        onConfirm={() => release.mutate()}
        onClose={() => setLeaving(false)}
      />
    </Card>
  );
}
