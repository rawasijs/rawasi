import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { PaymentGatewaySettings } from '@starter/api-types';
import type { Strings } from '@starter/strings';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CopyField } from '@/components/CopyField';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input, Select } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';
import { fieldError } from '@/lib/errors';
import { useGatewayName } from './words';

type FieldName = keyof Strings['paymentLinks']['settings']['fields'];
type Choice = keyof Strings['paymentLinks']['settings']['choices'];
type Provider = PaymentGatewaySettings['providers'][number]['name'];
/** Those whose webhook is set in a way of their own. */
const HINTS = { hyperpay: true, tabby: true, tamara: true } as const;
const TONES = { ok: 'text-brand', warn: 'text-amber', fail: 'text-danger' } as const;

/** The gateway customers pay through: its money goes to the account whose keys are here. */
export function PaymentSettingsPage() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.paymentLinks, 'settings'],
    queryFn: () => api.paymentLinks.settings(),
  });
  return (
    <>
      <PageHeader
        back={useBackToSettings()}
        title={t('paymentLinks.settings.title')}
        subtitle={t('paymentLinks.settings.subtitle')}
      />
      {q.isPending ? (
        <Skeleton rows={6} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <GatewayForm settings={q.data} />
      )}
    </>
  );
}

function GatewayForm({ settings: s }: { settings: PaymentGatewaySettings }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const gateway = useGatewayName();
  const [provider, setProvider] = useState<Provider>(
    s.provider ?? s.providers.find((p) => p.on)?.name ?? s.providers[0]!.name,
  );
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [leaving, setLeaving] = useState(false);
  const { fields = [], on = false } = s.providers.find((p) => p.name === provider) ?? {};
  const anyOn = s.providers.some((p) => p.on);
  const editable = can('payment-link-settings:update');
  const body = () => ({
    provider,
    // A secret left empty stays as it is kept.
    values: Object.fromEntries(
      fields.map((f) => [
        f.key,
        typed[f.key] ?? (f.kind === 'secret' ? '' : (f.value ?? f.choices[0] ?? '')),
      ]),
    ),
  });
  const changed = (words: string) => (now: PaymentGatewaySettings) => {
    client.setQueryData([...keys.paymentLinks, 'settings'], now);
    void client.invalidateQueries({ queryKey: keys.paymentLinks });
    setTyped({});
    setLeaving(false);
    toast(words);
  };
  const test = useMutation({ mutationFn: () => api.paymentLinks.testSettings(body()) });
  const save = useMutation({
    mutationFn: () => api.paymentLinks.saveSettings(body()),
    onSuccess: changed(t('integrations.saved')),
  });
  const off = useMutation({
    mutationFn: () => api.paymentLinks.turnOff(provider),
    onSuccess: changed(t('paymentLinks.settings.turnedOff')),
  });
  const type = (key: string, value: string) => {
    test.reset();
    save.reset();
    setTyped((all) => ({ ...all, [key]: value }));
  };
  const error = save.error ?? test.error;
  return (
    <Card aria-label={t('paymentLinks.settings.provider')}>
      <CardHeader
        title={t('paymentLinks.settings.provider')}
        aside={
          <Chip tone={anyOn ? 'brand' : 'amber'}>
            {t(anyOn ? 'paymentLinks.settings.on' : 'paymentLinks.settings.off')}
          </Chip>
        }
      />
      <form
        noValidate
        className="flex flex-col gap-4 p-4 pt-0"
        onSubmit={(e) => {
          e.preventDefault();
          test.reset();
          save.mutate();
        }}
      >
        <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4">
          {[false, true].map((splits) => {
            const label = t(
              splits ? 'paymentLinks.settings.split' : 'paymentLinks.settings.provider',
            );
            return (
              <div
                key={label}
                role="radiogroup"
                aria-label={label}
                className="flex flex-col gap-2.5"
              >
                {splits && (
                  <p>
                    <span className="font-semibold">{label}</span>{' '}
                    <span className="text-[13px] text-muted">
                      {t('paymentLinks.settings.splitHint')}
                    </span>
                  </p>
                )}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {s.providers
                    .filter((p) => p.splits === splits)
                    .map(({ name, on }) => (
                      <label
                        key={name}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 ${provider === name ? 'border-brand bg-brand-wash' : 'border-line hover:bg-ground'}`}
                      >
                        <input
                          type="radio"
                          name="gateway"
                          className="mt-1 size-4 accent-brand"
                          checked={provider === name}
                          onChange={() => {
                            test.reset();
                            save.reset();
                            setTyped({});
                            setProvider(name);
                          }}
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-semibold">{gateway(name)}</span>
                          <span className="text-[13px] text-muted">
                            {t(`paymentLinks.settings.providers.${name}`)}
                          </span>
                        </span>
                        {on && <Chip tone="brand">{t('paymentLinks.settings.inUse')}</Chip>}
                      </label>
                    ))}
                </div>
              </div>
            );
          })}
          {fields.length > 0 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              {fields.map((f) => {
                const label = t(`paymentLinks.settings.fields.${f.key as FieldName}`);
                const secret = f.kind === 'secret';
                return (
                  <Field
                    key={`${provider}.${f.key}`}
                    label={f.required ? label : `${label} ${t('common.optional')}`}
                    hint={
                      secret
                        ? f.value
                          ? t('integrations.kept', { preview: f.value })
                          : t('integrations.secret')
                        : undefined
                    }
                    error={fieldError(error, f.key)}
                  >
                    {(p) =>
                      f.kind === 'choice' ? (
                        <Select
                          {...p}
                          value={typed[f.key] ?? f.value ?? f.choices[0]}
                          onChange={(e) => type(f.key, e.target.value)}
                        >
                          {f.choices.map((c) => (
                            <option key={c} value={c}>
                              {t(`paymentLinks.settings.choices.${c as Choice}`)}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Input
                          {...p}
                          dir="ltr"
                          type={secret ? 'password' : 'text'}
                          // The gateway's, not the person's: no browser fills it or offers to keep it.
                          autoComplete={secret ? 'new-password' : 'off'}
                          placeholder={secret && f.value ? '••••••••••••' : undefined}
                          value={typed[f.key] ?? (secret ? '' : (f.value ?? ''))}
                          onChange={(e) => type(f.key, e.target.value)}
                        />
                      )
                    }
                  </Field>
                );
              })}
            </div>
          )}
        </fieldset>
        {provider !== 'test' && (
          <div className="flex flex-col gap-1.5">
            <p className="font-semibold">{t('integrations.webhook')}</p>
            <CopyField value={s.webhookUrl} label={t('integrations.webhook')} />
            <p className="text-[13px] text-muted">
              {t(
                provider in HINTS
                  ? `paymentLinks.settings.webhookHints.${provider as keyof typeof HINTS}`
                  : 'paymentLinks.settings.webhookHint',
              )}
            </p>
          </div>
        )}
        {test.data && (
          <p role="status" className={`text-[13.5px] break-words ${TONES[test.data.result]}`}>
            {t(`integrations.checks.${test.data.code}`, {
              to: '',
              said: test.data.meta.said ?? '',
            })}
          </p>
        )}
        <FormError error={error ?? off.error} />
        {editable && (
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" busy={save.isPending}>
              {t('integrations.save')}
            </Button>
            <Button variant="secondary" busy={test.isPending} onClick={() => test.mutate()}>
              {t('paymentLinks.settings.try')}
            </Button>
            {on && (
              <Button variant="ghost" onClick={() => setLeaving(true)}>
                {t('paymentLinks.settings.turnOff', { provider: gateway(provider) })}
              </Button>
            )}
          </div>
        )}
      </form>
      <ConfirmDialog
        open={leaving}
        title={t('paymentLinks.settings.turnOff', { provider: gateway(provider) })}
        text={t('paymentLinks.settings.turnOffText')}
        confirm={t('integrations.releaseConfirm')}
        busy={off.isPending}
        error={off.error}
        onConfirm={() => off.mutate()}
        onClose={() => setLeaving(false)}
      />
    </Card>
  );
}
